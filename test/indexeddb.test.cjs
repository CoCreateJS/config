const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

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
            this.writeTail = Promise.resolve();
        }
        createObjectStore(name, options = {}) {
            const store = { keyPath: options.keyPath ?? null, autoIncrement: Boolean(options.autoIncrement), records: new Map() };
            this.stores.set(name, store);
            return this.storeAPI(store, this.upgradeTransaction || null);
        }
        deleteObjectStore(name) { this.stores.delete(name); }
        storeAPI(store, transaction) {
            return {
                keyPath: store.keyPath,
                autoIncrement: store.autoIncrement,
                records: store.records,
                get: key => this.request(transaction, () => structuredClone(store.records.get(key))),
                getAll: () => this.request(transaction, () => [...store.records.values()].map(value => structuredClone(value))),
                put: (value, key) => this.request(transaction, () => {
                    const recordKey = store.keyPath === null ? key : value?.[store.keyPath];
                    if (recordKey === undefined) throw new Error('Invalid key');
                    store.records.set(recordKey, structuredClone(value));
                    return recordKey;
                }),
                delete: key => this.request(transaction, () => store.records.delete(key)),
                clear: () => this.request(transaction, () => store.records.clear())
            };
        }
        transaction(name, mode = 'readonly') {
            const store = this.stores.get(name);
            if (!store) throw new Error(`Missing store ${name}`);
            let release;
            const previous = mode === 'readwrite' ? this.writeTail : Promise.resolve();
            const completion = mode === 'readwrite' ? new Promise(resolve => { release = resolve; }) : null;
            if (completion) this.writeTail = previous.then(() => completion);
            const transaction = { error: null, pending: 0, ready: previous, release, completeQueued: false };
            transaction.objectStore = requestedName => {
                if (requestedName !== name) throw new Error(`Missing store ${requestedName}`);
                return this.storeAPI(store, transaction);
            };
            transaction.abort = () => {
                transaction.error = new Error('Transaction aborted');
                transaction.onabort?.();
                transaction.release?.();
            };
            return transaction;
        }
        request(transaction, operation) {
            const request = new FakeRequest();
            if (!transaction) {
                setTimeout(() => { request.result = operation(); request.onsuccess?.(); }, 0);
                return request;
            }
            transaction.pending++;
            setTimeout(async () => {
                await transaction.ready;
                try {
                    request.result = operation();
                    request.onsuccess?.();
                } catch (error) {
                    request.error = error;
                    transaction.error = error;
                    request.onerror?.();
                    transaction.onabort?.();
                    transaction.release?.();
                    return;
                }
                transaction.pending--;
                if (!transaction.pending && !transaction.completeQueued) {
                    transaction.completeQueued = true;
                    setTimeout(async () => {
                        await transaction.ready;
                        transaction.oncomplete?.();
                        transaction.release?.();
                    }, 0);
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
                const upgrading = !database || (version !== undefined && version > database.version);
                if (!database) {
                    database = new FakeDatabase(name, version || 1);
                    databases.set(name, database);
                } else if (upgrading) database.version = version;
                request.result = database;
                if (!upgrading) { request.onsuccess?.(); return; }

                const transaction = {
                    error: null, pending: 0, ready: Promise.resolve(), completeQueued: false,
                    objectStore: storeName => {
                        const store = database.stores.get(storeName);
                        if (!store) throw new Error(`Missing store ${storeName}`);
                        return database.storeAPI(store, transaction);
                    },
                    abort() { transaction.error = new Error('Transaction aborted'); }
                };
                database.upgradeTransaction = transaction;
                request.transaction = transaction;
                request.onupgradeneeded?.();
                const finish = () => {
                    if (transaction.pending) { setTimeout(finish, 0); return; }
                    database.upgradeTransaction = null;
                    request.onsuccess?.();
                };
                setTimeout(finish, 0);
            }, 0);
            return request;
        }
    };
}

async function importIsolatedBrowser(label) {
    const utilsUrl = pathToFileURL(path.resolve(__dirname, '../../utils/src/browser.js')).href;
    const coreSource = readFileSync(path.resolve(__dirname, '../src/core.js'), 'utf8')
        .replaceAll("from '@cocreate/utils'", `from '${utilsUrl}'`);
    const coreUrl = `data:text/javascript;base64,${Buffer.from(coreSource).toString('base64')}`;
    const browserSource = readFileSync(path.resolve(__dirname, '../src/browser.js'), 'utf8')
        .replaceAll("from './core.js'", `from '${coreUrl}'`)
        .replaceAll("from '@cocreate/utils'", `from '${utilsUrl}'`);
    const browserUrl = `data:text/javascript;base64,${Buffer.from(browserSource).toString('base64')}#${label}`;
    return import(browserUrl);
}

test('browser Config persists native values in system.config and preserves other browser data', async () => {
    const indexedDB = createIndexedDB();
    const storageValues = new Map([['manual', 'local-override'], ['unrelated', 'keep-me']]);
    let localStorageMutationCount = 0;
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
            setItem: (key, value) => { localStorageMutationCount++; storageValues.set(key, String(value)); },
            removeItem: key => { localStorageMutationCount++; storageValues.delete(key); },
            clear: () => { localStorageMutationCount++; storageValues.clear(); }
        },
        CoCreateConfig: {
            legacy: 'window-value',
            cache: 'legacy-cache',
            nested: { legacyValue: true },
            objectParent: { child: 'legacy-child' },
            'socket.frameSize': 512
        }
    };

    try {
        const { default: config } = await import(`../src/browser.js?indexeddb-test=${Date.now()}`);
        storageValues.set('localSocketMessage', '{"_id":"socket-ref","organizationId":"org-test"}');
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
        assert.equal(system.stores.get('config').keyPath, null);
        assert.equal(system.stores.get('state').records.get('state-1').value, 'preserved');
        assert.equal(system.stores.get('localSocketMessages').records.get('message-1').message, 'preserved');
        assert.equal(config.get('defaults.enabled'), true);
        await config.prompt({}, false, false);
        assert.equal(config.get('legacy'), 'window-value');
        assert.equal(config.get('manual'), 'local-override');
        assert.equal(config.get('cache'), 'legacy-cache', 'legacy global values override defaults');
        assert.equal(config.get('empty'), '', 'empty strings are present values');
        assert.deepEqual(config.get('localSocketMessage'), { _id: 'socket-ref', organizationId: 'org-test' },
            'native storage values remain observable as external overrides');
        assert.deepEqual(config.get('socket'), { frameSize: 512 }, 'flattened legacy keys resolve as their nested parent');
        assert.equal(config.get().socket.frameSize, 512, 'flattened legacy keys match complete snapshots');

        assert.strictEqual(config.set('cache', 'runtime-cache'), config);
        config.set('fallback', 'runtime-fallback');
        storageValues.set('cache', 'false');
        assert.equal(config.get('cache'), false, 'manual localStorage overrides runtime and legacy values');
        assert.equal((await config.prompt({ cache: {} }, true, false)).cache, false);
        await config.init();
        assert.equal(system.stores.get('config').records.get('config').cache, 'runtime-cache', 'prompt reads do not copy manual overrides into IndexedDB');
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

        const records = system.stores.get('config').records.get('config');
        assert.equal(records.flag, false);
        assert.equal(records.count, 0);
        assert.equal(records.text, 'native string');
        assert.deepEqual(records.list, [1, false]);
        assert.deepEqual(records.object, objectValue);
        assert.equal(records.nested.path, 'value');
        assert.equal(records.defaults, undefined, 'initialized defaults are not persisted');
        assert.equal(records.localSocketMessage, undefined, 'the Socket storage-event pointer stays transient');
        assert.equal(storageValues.get('localSocketMessage'), '{"_id":"socket-ref","organizationId":"org-test"}');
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
        assert.equal(system.stores.get('config').records.get('config').flag, undefined);
        assert.equal(system.stores.get('config').records.get('config').afterDelete, 'present');
        assert.equal(config.get('nested.child'), 'default-child');
        assert.equal(config.get('objectParent.child'), 'legacy-child');
        assert.equal(system.stores.get('config').records.get('config').objectParent.child, undefined);
        assert.equal(config.get('nested.keep'), 'manual-keep');

        assert.strictEqual(config.clear(), config);
        await config.init();
        assert.equal(system.stores.get('config').records.size, 0);
        assert.equal(storageValues.get('unrelated'), 'keep-me');
        assert.equal(storageValues.get('manual'), 'local-override');
        assert.equal(storageValues.get('localSocketMessage'), '{"_id":"socket-ref","organizationId":"org-test"}');
        assert.equal(localStorageMutationCount, 0, 'Config operations never mutate native localStorage');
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

test('browser Config migrates per-key records without changing other system stores', async () => {
    const indexedDB = createIndexedDB();
    await new Promise((resolve, reject) => {
        const request = indexedDB.open('system');
        request.onupgradeneeded = () => {
            const configStore = request.result.createObjectStore('config', { keyPath: 'key' });
            configStore.records.set('host', { key: 'host', value: 'cocreatejs.com' });
            configStore.records.set('socket.frameSize', { key: 'socket.frameSize', value: 65536 });
            configStore.records.set('localSocketMessage', { key: 'localSocketMessage', value: 'transient' });
            const state = request.result.createObjectStore('state', { keyPath: 'uuid' });
            state.records.set('state-1', { uuid: 'state-1', value: 'keep' });
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve();
    });
    globalThis.indexedDB = indexedDB;
    globalThis.window = { localStorage: { getItem: () => null } };
    try {
        const { default: config } = await importIsolatedBrowser(`migration-${Date.now()}`);
        await config.init();
        const system = indexedDB.databases.get('system');
        assert.equal(system.stores.get('config').keyPath, null);
        assert.deepEqual(system.stores.get('config').records.get('config'), {
            host: 'cocreatejs.com', socket: { frameSize: 65536 }
        });
        assert.equal(config.get('host'), 'cocreatejs.com');
        assert.deepEqual(config.get('socket'), { frameSize: 65536 });
        assert.equal(system.stores.get('state').records.get('state-1').value, 'keep');
    } finally {
        delete globalThis.window;
        delete globalThis.indexedDB;
    }
});

test('separate Config contexts preserve concurrent runtime mutations', async () => {
    const indexedDB = createIndexedDB();
    const storageValues = new Map();
    globalThis.indexedDB = indexedDB;
    globalThis.window = { localStorage: { getItem: key => storageValues.get(key) ?? null } };
    try {
        const [{ default: first }, { default: second }] = await Promise.all([
            importIsolatedBrowser(`first-${Date.now()}`), importIsolatedBrowser(`second-${Date.now()}`)
        ]);
        await Promise.all([first.init(), second.init()]);
        first.set('firstContext', { value: 1 });
        second.set('secondContext', { value: 2 });
        await Promise.all([first.init(), second.init()]);
        const system = indexedDB.databases.get('system');
        assert.deepEqual(system.stores.get('config').records.get('config'), {
            firstContext: { value: 1 }, secondContext: { value: 2 }
        });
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
