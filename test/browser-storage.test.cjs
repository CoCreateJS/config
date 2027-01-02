const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../src/browser.js'), 'utf8')
    .replace("import { configAPI, registerAdapter } from './core.js';", '')
    .replace("import { dotNotationToObject, getValueFromObject } from '@cocreate/utils';", '')
    .replace('export default configAPI;', '');

test('browser Config exposes localStorage as a read-only source', () => {
    const values = new Map([['token', 'existing-session'], ['clientId', 'existing-client']]);
    const localStorage = {
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: key => values.delete(key)
    };
    let adapter;
    vm.runInNewContext(source, {
        window: { localStorage }, configAPI: {},
        dotNotationToObject: () => ({}),
        getValueFromObject: () => undefined,
        registerAdapter: value => { adapter = value; }
    });
    assert.equal(adapter.getLocalStorageItem('token'), 'existing-session');
    assert.equal(adapter.getLocalStorageItem('clientId'), 'existing-client');
    assert.equal(adapter.setLocalStorageItem, undefined);
    assert.equal(adapter.removeLocalStorageItem, undefined);
    assert.equal(adapter.clearLocalStorage, undefined);
    assert.deepEqual([...values], [['token', 'existing-session'], ['clientId', 'existing-client']]);
});

test('blocked browser storage does not prevent Config initialization', () => {
    const window = {};
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('Blocked'); } });
    let adapter;
    vm.runInNewContext(source, {
        window, configAPI: {}, dotNotationToObject: () => ({}), getValueFromObject: () => undefined,
        registerAdapter: value => { adapter = value; }
    });
    assert.equal(adapter.getLocalStorageItem('token'), null);
});
