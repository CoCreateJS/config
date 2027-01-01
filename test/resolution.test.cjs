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
