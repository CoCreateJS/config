const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

class FakeRequest {}

function createIndexedDB() {
    const databases = new Map();
    const makeNames = stores => ({ contains: name => stores.has(name) });

    class FakeDatabase {
        constructor(name, version = 1) {
            this.name = name;
            this.version = version;
            this.stores = new Map();
            this.objectStoreNames = makeNames(this.stores);
        }
        createObjectStore(name, options = {}) {
            const store = { keyPath: options.keyPath, records: new Map() };
            this.stores.set(name, store);
            return store;
        }
        transaction(name) {
            const transaction = { error: null };
            const store = this.stores.get(name);
            if (!store) throw new Error(`Missing store ${name}`);
            transaction.objectStore = () => ({
                keyPath: store.keyPath,
                getAll: () => this.#request(transaction, () => [...store.records.values()]),
                put: value => this.#request(transaction, () => {
                    if (typeof value?.[store.keyPath] !== 'string') throw new Error('Invalid key');
                    store.records.set(value[store.keyPath], structuredClone(value));
                    return value[store.keyPath];
                }),
                delete: key => this.#request(transaction, () => store.records.delete(key)),
                clear: () => this.#request(transaction, () => store.records.clear())
            });
            return transaction;
        }
        #request(transaction, operation) {
            const request = new FakeRequest();
            setTimeout(() => {
                try {
                    request.result = operation();
                    request.onsuccess?.();
                    setTimeout(() => transaction.oncomplete?.(), 0);
                } catch (error) {
                    request.error = error;
                    transaction.error = error;
                    request.onerror?.();
                    transaction.onabort?.();
                }
            }, 0);
            return request;
        }
        close() {}
    }

    return {
        databases,
        open(name, version) {
            const request = new FakeRequest();
            setTimeout(() => {
                let database = databases.get(name);
                if (database && version !== undefined && version < database.version) {
                    request.error = Object.assign(new Error('VersionError'), { name: 'VersionError' });
                    request.onerror?.();
                    return;
                }
                if (!database) {
                    database = new FakeDatabase(name, version || 1);
                    databases.set(name, database);
                    request.result = database;
                    request.transaction = {};
                    request.onupgradeneeded?.();
                } else if (version !== undefined && version > database.version) {
                    database.version = version;
                    request.result = database;
                    request.transaction = {};
                    request.onupgradeneeded?.();
                } else {
                    request.result = database;
                }
                request.onsuccess?.();
            }, 0);
            return request;
        }
    };
}

test('browser Config persists native values in system.config and preserves other browser data', async () => {
    const indexedDB = createIndexedDB();
    const storageValues = new Map([['manual', 'local-override'], ['unrelated', 'keep-me']]);
    await new Promise((resolve, reject) => {
        const request = indexedDB.open('system');
        request.onupgradeneeded = () => {
            const state = request.result.createObjectStore('state', { keyPath: 'uuid' });
            state.records.set('state-1', { uuid: 'state-1', value: 'preserved' });
            const messages = request.result.createObjectStore('localSocketMessages', { keyPath: '_id' });
            messages.records.set('message-1', { _id: 'message-1', message: 'preserved' });
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve();
    });
    globalThis.indexedDB = indexedDB;
    globalThis.window = {
        localStorage: {
            getItem: key => storageValues.get(key) ?? null,
            setItem: (key, value) => storageValues.set(key, String(value)),
            removeItem: key => storageValues.delete(key),
            clear: () => storageValues.clear()
        },
        CoCreateConfig: {
            legacy: 'window-value',
            cache: 'legacy-cache',
            nested: { legacyValue: true },
            objectParent: { child: 'legacy-child' }
        }
    };

    try {
        const { default: config } = await import(`../src/browser.js?indexeddb-test=${Date.now()}`);
        await config.init({
            defaults: { enabled: true },
            cache: 'default-cache',
            fallback: 'default-fallback',
            empty: '',
            nested: { child: 'default-child', keep: 'default-keep' },
            objectParent: { child: 'default-child', keep: 'default-keep' }
        });
        const system = indexedDB.databases.get('system');
        assert.ok(system, 'initialization creates the system database');
        assert.ok(system.objectStoreNames.contains('config'));
        assert.ok(system.objectStoreNames.contains('state'));
        assert.ok(system.objectStoreNames.contains('localSocketMessages'));
        assert.equal(system.stores.get('config').keyPath, 'key');
        assert.equal(system.stores.get('state').records.get('state-1').value, 'preserved');
        assert.equal(system.stores.get('localSocketMessages').records.get('message-1').message, 'preserved');
        assert.equal(config.get('defaults.enabled'), true);
        await config.prompt({}, false, false);
        assert.equal(config.get('legacy'), 'window-value');
        assert.equal(config.get('manual'), 'local-override');
        assert.equal(config.get('cache'), 'legacy-cache', 'legacy global values override defaults');
        assert.equal(config.get('empty'), '', 'empty strings are present values');

        assert.strictEqual(config.set('cache', 'runtime-cache'), config);
        config.set('fallback', 'runtime-fallback');
        storageValues.set('cache', 'false');
        assert.equal(config.get('cache'), false, 'manual localStorage overrides runtime and legacy values');
        assert.equal((await config.prompt({ cache: {} }, true, false)).cache, false);
        await config.init();
        assert.equal(system.stores.get('config').records.get('cache').value, 'runtime-cache', 'prompt reads do not copy manual overrides into IndexedDB');
        config.set('cache', 'runtime-updated');
        assert.equal(config.get('cache'), false, 'runtime writes do not override manual localStorage');
        assert.equal(storageValues.get('cache'), 'false');
        storageValues.set('cache', '0');
        assert.equal(config.get('cache'), 0);
        storageValues.set('cache', '""');
        assert.equal(config.get('cache'), '');
        storageValues.set('cache', 'manual text');
        assert.equal(config.get('cache'), 'manual text');
        storageValues.delete('cache');
        assert.equal(config.get('cache'), 'runtime-updated', 'removing a manual override restores IndexedDB');
        storageValues.set('cache', 'manual text');
        assert.strictEqual(config.delete('cache'), config);
        assert.equal(config.get('cache'), 'manual text', 'runtime deletion does not remove a manual override');
        storageValues.delete('cache');
        assert.equal(config.get('cache'), 'legacy-cache');
        assert.strictEqual(config.delete('fallback'), config);
        assert.equal(config.get('fallback'), 'default-fallback', 'deleting a runtime value restores its default');

        config.set('nested.child', 'runtime-child');
        config.set('objectParent', { child: 'runtime-child', keep: 'runtime-keep' });
        storageValues.set('nested.keep', '"manual-keep"');
        assert.equal(config.get('nested.child'), 'runtime-child');
        assert.equal(config.get('nested.keep'), 'manual-keep');
        assert.deepEqual(config.get('nested'), {
            child: 'runtime-child', keep: 'manual-keep', legacyValue: true
        });

        storageValues.set('nested', '{"child":"manual-parent","manual":true}');
        assert.equal(config.get('nested.child'), 'manual-parent', 'manual ancestor objects override lower-priority children');
        assert.deepEqual(config.get('nested'), {
            child: 'manual-parent', keep: 'manual-keep', legacyValue: true, manual: true
        });
        storageValues.set('nested', 'false');
        assert.equal(config.get('nested.child'), null, 'a manual scalar ancestor blocks lower-priority descendants');
        storageValues.set('nested.child', '"manual-child"');
        assert.equal(config.get('nested.child'), 'manual-child', 'a more specific manual child can override its scalar ancestor');
        assert.deepEqual(config.get('nested'), { keep: 'manual-keep', child: 'manual-child' });
        storageValues.delete('nested');
        storageValues.delete('nested.child');

        const objectValue = { nested: ['kept', 3] };
        config.set('flag', false);
        config.set('count', 0);
        config.set('text', 'native string');
        config.set('list', [1, false]);
        config.set('object', objectValue);
        config.set('nested.path', 'value');
        config.set('localSocketMessage', 'transient-pointer');
        await config.init();

        const originalLegacyConfig = window.CoCreateConfig;
        window.CoCreateConfig = new Proxy(originalLegacyConfig, {
            ownKeys() { throw new Error('keyed read enumerated the complete configuration'); }
        });
        assert.equal(config.get('flag'), false, 'scalar reads use direct path lookup');
        assert.equal(config.get('nested.child'), 'runtime-child', 'nested scalar reads use direct path lookup');
        assert.equal(config.get('missing.key'), null);
        assert.throws(() => config.get(), /keyed read enumerated the complete configuration/,
            'only get() without arguments traverses the complete configuration');
        window.CoCreateConfig = originalLegacyConfig;

        storageValues.set('list', '[2,false]');
        storageValues.set('object', '{"manual":true}');
        assert.deepEqual(config.get('list'), [2, false]);
        assert.equal(config.get('list.0'), 2, 'an indexed read resolves through a manual array override');
        assert.equal(config.get('list.1'), false, 'falsy values in manual arrays remain present');
        assert.equal(config.get('list.2'), null, 'a missing manual array index does not fall back to lower values');
        assert.deepEqual(config.get('object'), { nested: ['kept', 3], manual: true });
        storageValues.set('object.nested', '[4,false]');
        assert.deepEqual(config.get('object'), { nested: [4, false], manual: true },
            'a manual array replaces a lower-priority nested array');
        storageValues.delete('object.nested');
        storageValues.delete('list');
        storageValues.delete('object');

        const records = new Map(system.stores.get('config').records);
        assert.equal(records.get('flag').value, false);
        assert.equal(records.get('count').value, 0);
        assert.equal(records.get('text').value, 'native string');
        assert.deepEqual(records.get('list').value, [1, false]);
        assert.deepEqual(records.get('object').value, objectValue);
        assert.equal(records.get('nested.path').value, 'value');
        assert.equal(records.has('defaults.enabled'), false, 'initialized defaults are not persisted');
        assert.equal(records.has('localSocketMessage'), false, 'the Socket storage-event pointer stays transient');
        assert.equal(storageValues.get('localSocketMessage'), 'transient-pointer');
        assert.equal(storageValues.has('flag'), false, 'ordinary Config writes do not use localStorage');
        assert.equal(config.get('flag'), false, 'reads reflect mutations immediately');

        const snapshot = config.get();
        assert.equal(snapshot.localSocketMessage, undefined);
        assert.equal(snapshot.manual, undefined, 'unknown localStorage values are omitted from snapshots');
        assert.equal(snapshot.unrelated, undefined, 'unrelated localStorage values are omitted');
        for (const path of ['nested.child', 'nested.keep', 'flag', 'count', 'list', 'object']) {
            assert.deepEqual(config.get(path), path.split('.').reduce((value, key) => value?.[key], snapshot),
                `keyed read agrees with the effective snapshot for ${path}`);
        }
        snapshot.nested.child = 'snapshot mutation';
        assert.equal(config.get('nested.child'), 'runtime-child', 'snapshots do not expose mutable internal state');
        snapshot.object.nested[0] = 'snapshot mutation';
        assert.equal(config.get('object').nested[0], 'kept');

        config.delete('flag');
        assert.strictEqual(config.remove('nested.child'), config);
        config.delete('objectParent.child');
        config.set('afterDelete', 'present');
        await config.init();
        assert.equal(system.stores.get('config').records.has('flag'), false);
        assert.equal(system.stores.get('config').records.has('afterDelete'), true);
        assert.equal(config.get('nested.child'), 'default-child');
        assert.equal(config.get('objectParent.child'), 'legacy-child');
        assert.equal(system.stores.get('config').records.get('objectParent').value.child, undefined);
        assert.equal(config.get('nested.keep'), 'manual-keep');

        assert.strictEqual(config.clear(), config);
        await config.init();
        assert.equal(system.stores.get('config').records.size, 0);
        assert.equal(storageValues.get('unrelated'), 'keep-me');
        assert.equal(storageValues.get('manual'), 'local-override');
        assert.equal(storageValues.get('localSocketMessage'), 'transient-pointer');
        assert.equal(config.get('defaults.enabled'), true, 'clear retains initialized defaults');
        assert.equal(config.get('cache'), 'legacy-cache');

        delete globalThis.window;
        config.set('workerValue', 42);
        await config.init();
        assert.equal(config.get('workerValue'), 42, 'IndexedDB access does not require a window global');
    } finally {
        delete globalThis.window;
        delete globalThis.indexedDB;
    }
});

test('browser initialization reports unavailable IndexedDB instead of silently falling back', () => {
    const script = `
        globalThis.window = {};
        const { default: config } = await import(${JSON.stringify(require.resolve('../src/browser.js'))});
        await config.init().then(
            () => { throw new Error('Expected IndexedDB initialization to reject'); },
            error => { if (!error.message.includes('IndexedDB is unavailable')) throw error; }
        );
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: process.cwd(), encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr);
});

test('blocked database opens reject after the configured wait bound', () => {
    const script = `
        globalThis.window = {};
        globalThis.indexedDB = { open() { const request = {}; setTimeout(() => request.onblocked?.(), 0); return request; } };
        const { default: config } = await import(${JSON.stringify(require.resolve('../src/browser.js'))});
        await config.init().then(
            () => { throw new Error('Expected blocked IndexedDB initialization to reject'); },
            error => { if (!error.message.includes('Timed out waiting')) throw error; }
        );
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: process.cwd(), encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr);
});
