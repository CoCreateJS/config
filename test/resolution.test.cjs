const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

test('local, global, and environment values resolve in order while preserving presence semantics', t => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cocreate-config-resolution-'));
    const project = path.join(home, 'project.js');
    fs.mkdirSync(path.join(home, '.cocreate'), { recursive: true });
    fs.writeFileSync(project, `export default ${JSON.stringify({
        localPriority: 'local-value',
        globalPriority: '',
        environmentFallback: '',
        localFalse: false,
        localZero: 0,
        localEmptyArray: [],
        nullFallback: null,
        emptyFallback: ''
    })};\n`);
    fs.writeFileSync(path.join(home, '.cocreate', 'config.js'), `export default ${JSON.stringify({
        localPriority: 'global-value',
        globalPriority: 'global-value',
        globalFalse: false,
        globalZero: 0,
        globalEmptyArray: [],
        globalNullFallback: null,
        globalEmptyFallback: ''
    })};\n`);

    const moduleUrl = pathToFileURL(path.resolve(__dirname, '../src/server.js')).href;
    const script = `
        const { default: config } = await import(${JSON.stringify(moduleUrl)});
        const environmentBefore = Object.fromEntries(['localPriority', 'globalPriority', 'environmentFallback', 'nullFallback', 'emptyFallback', 'globalNullFallback', 'globalEmptyFallback'].map(key => [key, process.env[key]]));
        const prompt = await config.prompt({
            localPriority: '', globalPriority: '', environmentFallback: '',
            nullFallback: '', emptyFallback: '', globalNullFallback: '', globalEmptyFallback: '',
            absent: ''
        }, true, false, ${JSON.stringify(project)});
        const values = Object.fromEntries([
            'localPriority', 'globalPriority', 'environmentFallback', 'nullFallback', 'emptyFallback',
            'globalNullFallback', 'globalEmptyFallback', 'localFalse', 'localZero', 'localEmptyArray',
            'globalFalse', 'globalZero', 'globalEmptyArray'
        ].map(key => [key, config.get(key)]));
        config.set('setOnly', 'stored-value');
        const environmentAfterSet = process.env.setOnly;
        process.env.externalAfterClear = 'external-value';
        config.clear();
        console.log(JSON.stringify({
            prompt, values, environmentBefore,
            environmentAfter: Object.fromEntries(['localPriority', 'globalPriority', 'environmentFallback', 'nullFallback', 'emptyFallback', 'globalNullFallback', 'globalEmptyFallback'].map(key => [key, process.env[key]])),
            environmentAfterSet,
            externalAfterClear: process.env.externalAfterClear
        }));
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: home,
        env: {
            ...process.env,
            HOME: home,
            localPriority: 'environment-value',
            globalPriority: 'environment-value',
            environmentFallback: 'environment-value',
            nullFallback: 'environment-value',
            emptyFallback: 'environment-value',
            globalNullFallback: 'environment-value',
            globalEmptyFallback: 'environment-value'
        },
        encoding: 'utf8'
    });
    t.after(() => fs.rmSync(home, { recursive: true, force: true }));
    assert.equal(result.status, 0, result.stderr);
    const values = JSON.parse(result.stdout);
    assert.equal(values.prompt.localPriority, 'local-value');
    assert.equal(values.prompt.globalPriority, 'global-value');
    assert.equal(values.prompt.environmentFallback, 'environment-value');
    assert.equal(values.prompt.nullFallback, 'environment-value');
    assert.equal(values.prompt.emptyFallback, 'environment-value');
    assert.equal(values.prompt.globalNullFallback, 'environment-value');
    assert.equal(values.prompt.globalEmptyFallback, 'environment-value');
    assert.equal(values.prompt.absent, undefined);
    assert.equal(values.values.localPriority, 'local-value');
    assert.equal(values.values.globalPriority, 'global-value');
    assert.equal(values.values.environmentFallback, 'environment-value');
    assert.equal(values.values.localFalse, false);
    assert.equal(values.values.localZero, 0);
    assert.deepEqual(values.values.localEmptyArray, []);
    assert.equal(values.values.globalFalse, false);
    assert.equal(values.values.globalZero, 0);
    assert.deepEqual(values.values.globalEmptyArray, []);
    assert.deepEqual(values.environmentAfter, values.environmentBefore);
    assert.equal(values.environmentAfterSet, undefined);
    assert.equal(values.externalAfterClear, 'external-value');
});

test('global resolution uses the prompt cache and set, del, and clear keep it consistent', t => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cocreate-config-cache-'));
    const project = path.join(home, 'project.js');
    const globalConfig = path.join(home, '.cocreate', 'config.js');
    fs.mkdirSync(path.dirname(globalConfig), { recursive: true });
    fs.writeFileSync(project, 'export default { localValue: "local" };\n');
    fs.writeFileSync(globalConfig, 'export default { globalValue: "global", nested: { deleteValue: "remove" } };\n');

    const moduleUrl = pathToFileURL(path.resolve(__dirname, '../src/server.js')).href;
    const script = `
        const fs = await import('node:fs');
        const path = await import('node:path');
        const home = process.env.HOME;
        const globalPath = path.join(home, '.cocreate', 'config.js');
        const readFileSync = fs.default.readFileSync;
        let globalReads = 0;
        fs.default.readFileSync = function (filePath, ...args) {
            if (typeof filePath === 'string' && path.resolve(filePath) === globalPath) globalReads++;
            return readFileSync.call(this, filePath, ...args);
        };
        const { default: config } = await import(${JSON.stringify(moduleUrl)});
        process.env.globalValue = 'environment-global';
        process.env.environmentValue = 'environment-fallback';
        process.env.externalAfterClear = 'external-value';
        const schema = { localValue: '', globalValue: '', environmentValue: '', missingValue: '' };
        const first = await config.prompt(schema, true, false, ${JSON.stringify(project)});
        const readsAfterPrompt = globalReads;
        const readValues = [];
        for (let i = 0; i < 1000; i++) {
            readValues.push(config.get('globalValue'), config.get('environmentValue'), config.get('missingValue'));
        }
        const readsAfterCachedLookups = globalReads;
        const cachedGlobalValue = config.get('globalValue');

        fs.default.writeFileSync(globalPath, 'export default { globalValue: "external-refresh", nested: { deleteValue: "remove" } };\\n');
        const beforePromptRefresh = config.get('globalValue');
        const refreshed = await config.prompt(schema, true, false, ${JSON.stringify(project)});
        const readsAfterPromptRefresh = globalReads;

        config.set('nested.setValue', 'updated-by-set');
        const afterSet = config.get('nested.setValue');
        const readsAfterSet = globalReads;
        config.delete('nested.deleteValue');
        const afterDelete = config.get('nested.deleteValue');
        const readsAfterDelete = globalReads;
        const persistedText = readFileSync.call(fs.default, globalPath, 'utf8');

        config.clear();
        const afterClear = config.get('globalValue');
        const readsAfterClear = globalReads;
        const afterReload = await config.prompt(schema, true, false, ${JSON.stringify(project)});
        const readsAfterReload = globalReads;
        console.log(JSON.stringify({
            first, cachedGlobalValue, readsAfterPrompt, readsAfterCachedLookups,
            beforePromptRefresh, refreshed, readsAfterPromptRefresh,
            afterSet, readsAfterSet, afterDelete, readsAfterDelete, persistedText,
            afterClear, readsAfterClear, afterReload, readsAfterReload,
            environmentAfterClear: process.env.externalAfterClear
        }));
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: home,
        env: { ...process.env, HOME: home },
        encoding: 'utf8'
    });
    t.after(() => fs.rmSync(home, { recursive: true, force: true }));
    assert.equal(result.status, 0, result.stderr);
    const values = JSON.parse(result.stdout);
    assert.equal(values.first.localValue, 'local');
    assert.equal(values.first.globalValue, 'global');
    assert.equal(values.first.environmentValue, 'environment-fallback');
    assert.equal(values.cachedGlobalValue, 'global');
    assert.equal(values.readsAfterPrompt, 1);
    assert.equal(values.readsAfterCachedLookups, 1);
    assert.equal(values.beforePromptRefresh, 'global');
    assert.equal(values.refreshed.globalValue, 'external-refresh');
    assert.equal(values.readsAfterPromptRefresh, 2);
    assert.equal(values.afterSet, 'updated-by-set');
    assert.equal(values.readsAfterSet, 3);
    assert.equal(values.afterDelete, null);
    assert.equal(values.readsAfterDelete, 4);
    assert.match(values.persistedText, /updated-by-set/);
    assert.match(values.persistedText, /"setValue": "updated-by-set"/);
    assert.doesNotMatch(values.persistedText, /deleteValue/);
    assert.equal(values.afterClear, 'environment-global');
    assert.equal(values.readsAfterClear, 4);
    assert.equal(values.afterReload.globalValue, 'external-refresh');
    assert.equal(values.readsAfterReload, 5);
    assert.equal(values.environmentAfterClear, 'external-value');
});

test('independent application configurations do not inherit omitted settings', t => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cocreate-config-isolation-'));
    const appDirectory = path.join(home, 'apps');
    fs.mkdirSync(appDirectory, { recursive: true });
    const appA = path.join(appDirectory, 'A.js');
    const appB = path.join(appDirectory, 'B.js');
    fs.writeFileSync(appA, `export default ${JSON.stringify({ apps: {
        appId: 'alpha.test', capabilities: ['apps.android'],
        nativeAuthorization: ['java.lang.Runtime'], allowedOrigins: ['https://alpha.example']
    } })};\n`);
    fs.writeFileSync(appB, `export default ${JSON.stringify({ apps: { appId: 'beta.test' } })};\n`);
    const moduleUrl = pathToFileURL(path.resolve(__dirname, '../src/server.js')).href;
    const script = `
        const { default: config } = await import(${JSON.stringify(moduleUrl)});
        const schema = { apps: {}, 'apps.appId': '', 'apps.capabilities': [], 'apps.nativeAuthorization': [], 'apps.allowedOrigins': [] };
        const first = await config.prompt(schema, true, true, ${JSON.stringify(appA)});
        const secondWithoutClear = await config.prompt(schema, true, true, ${JSON.stringify(appB)});
        config.clear();
        const secondAfterClear = await config.prompt(schema, true, true, ${JSON.stringify(appB)});
        console.log(JSON.stringify({ first: first.apps, secondWithoutClear: secondWithoutClear.apps, secondAfterClear: secondAfterClear.apps }));
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: appDirectory,
        env: { ...process.env, HOME: home },
        encoding: 'utf8'
    });
    t.after(() => fs.rmSync(home, { recursive: true, force: true }));
    assert.equal(result.status, 0, result.stderr);
    const values = JSON.parse(result.stdout);
    assert.deepEqual(values.first, {
        appId: 'alpha.test', capabilities: ['apps.android'],
        nativeAuthorization: ['java.lang.Runtime'], allowedOrigins: ['https://alpha.example']
    });
    assert.deepEqual(values.secondWithoutClear, { appId: 'beta.test' });
    assert.deepEqual(values.secondAfterClear, { appId: 'beta.test' });
});
