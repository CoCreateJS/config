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
        CoCreateConfig: { legacy: 'window-value' }
    };

    try {
        const { default: config } = await import(`../src/browser.js?indexeddb-test=${Date.now()}`);
        await config.init({ defaults: { enabled: true } });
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

        const objectValue = { nested: ['kept', 3] };
        config.set('flag', false);
        config.set('count', 0);
        config.set('text', 'native string');
        config.set('list', [1, false]);
        config.set('object', objectValue);
        config.set('nested.path', 'value');
        config.set('localSocketMessage', 'transient-pointer');
        await config.init();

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

        config.delete('flag');
        config.set('afterDelete', 'present');
        await config.init();
        assert.equal(system.stores.get('config').records.has('flag'), false);
        assert.equal(system.stores.get('config').records.has('afterDelete'), true);

        config.clear();
        await config.init();
        assert.equal(system.stores.get('config').records.size, 0);
        assert.equal(storageValues.get('unrelated'), 'keep-me');
        assert.equal(storageValues.get('manual'), 'local-override');
        assert.equal(storageValues.get('localSocketMessage'), 'transient-pointer');
        assert.equal(config.get('defaults.enabled'), true, 'clear retains initialized defaults');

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
