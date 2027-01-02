const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

function runModule(sourcePath, source, env = {}) {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', source], {
        cwd: path.dirname(sourcePath),
        env: { ...process.env, ...env },
        encoding: 'utf8'
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
}

test('browser initialization supplies merged defaults below existing runtime values', () => {
    const browserPath = path.resolve(__dirname, '../src/browser.js');
    const source = `
        import assert from 'node:assert/strict';
        const values = new Map();
        globalThis.window = {
            localStorage: {
                getItem: key => values.get(key) ?? null,
                setItem: (key, value) => values.set(key, String(value)),
                removeItem: key => values.delete(key),
                clear: () => values.clear()
            },
            CoCreateConfig: { host: 'window-host', legacy: true }
        };
        const stores = new Map();
        const database = {
            version: 1,
            objectStoreNames: { contains: name => stores.has(name) },
            createObjectStore(name, options = {}) {
                const store = { keyPath: options.keyPath ?? null, records: new Map() };
                stores.set(name, store);
                return store;
            },
            close() {},
            transaction(name) {
                const store = stores.get(name);
                const transaction = {};
                transaction.objectStore = () => ({
                    keyPath: store.keyPath,
                    get: key => request(() => structuredClone(store.records.get(key)), transaction),
                    getAll: () => request(() => [...store.records.values()], transaction),
                    put: (value, key) => request(() => { store.records.set(key, structuredClone(value)); return key; }, transaction),
                    delete: key => request(() => store.records.delete(key), transaction),
                    clear: () => request(() => store.records.clear(), transaction)
                });
                return transaction;
            }
        };
        function request(operation, transaction) {
            const result = {};
            setTimeout(() => {
                result.result = operation();
                result.onsuccess?.();
                setTimeout(() => transaction.oncomplete?.(), 0);
            }, 0);
            return result;
        }
        globalThis.indexedDB = {
            open() {
                const result = {};
                setTimeout(() => {
                    result.result = database;
                    if (!stores.has('config')) result.onupgradeneeded?.();
                    result.onsuccess?.();
                }, 0);
                return result;
            }
        };
        const { default: config } = await import(${JSON.stringify(pathToFileURL(browserPath).href)});
        await config.init({ host: 'wss://compiled-one', plugins: { first: true }, nested: { first: 1 } });
        assert.equal(config.get('host'), 'window-host');
        config.set('host', 'wss://runtime-override');
        await config.init({ host: 'wss://compiled-two', plugins: { second: true }, nested: { second: 2 }, 'nested.third': 3 });
        assert.equal(config.get('host'), 'wss://runtime-override');
        assert.deepEqual(config.get('plugins'), { first: true, second: true });
        assert.deepEqual(config.get('nested'), { first: 1, second: 2, third: 3 });
        config.clear();
        assert.equal(config.get('host'), 'window-host');
        assert.deepEqual(config.get('plugins'), { first: true, second: true });
        const prompted = await config.prompt({ host: '' }, true, false);
        assert.equal(prompted.host, 'window-host');
        assert.equal(config.get('host'), 'window-host');
        console.log(JSON.stringify({ host: config.get('host'), legacy: config.get('legacy') }));
    `;
    const result = runModule(browserPath, source);
    assert.deepEqual(result, { host: 'window-host', legacy: true });
});

test('server defaults resolve after environment and server-bound init remains available', () => {
    const serverPath = path.resolve(__dirname, '../src/server.js');
    const source = `
        import assert from 'node:assert/strict';
        const { default: config } = await import(${JSON.stringify(pathToFileURL(serverPath).href)});
        await config.init({ host: 'compiled-host', nested: { first: 1 }, 'nested.second': 2 });
        assert.equal(config.get('host'), 'environment-host');
        assert.deepEqual(config.get('nested'), { first: 1, second: 2 });
        assert.equal(config.get('onlyDefault'), null);
        await config.init({ onlyDefault: 'kept' });
        assert.equal(config.get('onlyDefault'), 'kept');
        const scoped = config.init({
            organizationId: 'org-test',
            db: { execute: async request => ({ object: [{ enabled: true, type: request.filter.query.type, config: { value: 'service' } }] }) }
        });
        const response = await scoped.query('service');
        assert.deepEqual(response, { value: 'service' });
        assert.equal(config.get('organizationId'), null);
        const eventServer = { on() {}, once() {}, off() {}, emit() {} };
        assert.notEqual(config.init(eventServer), config);
        console.log(JSON.stringify({ host: config.get('host'), onlyDefault: config.get('onlyDefault') }));
    `;
    const result = runModule(serverPath, source, { host: 'environment-host' });
    assert.deepEqual(result, { host: 'environment-host', onlyDefault: 'kept' });
});
