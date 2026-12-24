const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

test('get and prompt skip empty values while preserving valid falsy values and precedence', t => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cocreate-config-resolution-'));
    const project = path.join(home, 'project.js');
    fs.mkdirSync(path.join(home, '.cocreate'), { recursive: true });
    fs.writeFileSync(project, `export default ${JSON.stringify({
        organizationId: '',
        host: '',
        localFalse: false,
        localZero: 0,
        localEmptyArray: [],
        emptyEnvFallback: ''
    })};\n`);
    fs.writeFileSync(path.join(home, '.cocreate', 'config.js'), `export default ${JSON.stringify({
        organizationId: 'global-org',
        host: 'global.example',
        fallback: 'global-value',
        emptyEnvFallback: 'global-after-empty-env',
        globalFalse: false,
        globalZero: 0,
        globalEmptyArray: []
    })};\n`);

    const moduleUrl = pathToFileURL(path.resolve(__dirname, '../src/server.js')).href;
    const script = `
        const { default: config } = await import(${JSON.stringify(moduleUrl)});
        const prompt = await config.prompt({ organizationId: '', host: '', fallback: '', emptyEnvFallback: '' }, true, false, ${JSON.stringify(project)});
        console.log(JSON.stringify({
            prompt,
            organizationId: config.get('organizationId'),
            host: config.get('host'),
            fallback: config.get('fallback'),
            emptyEnvFallback: config.get('emptyEnvFallback'),
            localFalse: config.get('localFalse'),
            localZero: config.get('localZero'),
            localEmptyArray: config.get('localEmptyArray'),
            globalFalse: config.get('globalFalse'),
            globalZero: config.get('globalZero'),
            globalEmptyArray: config.get('globalEmptyArray')
        }));
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: home,
        env: { ...process.env, HOME: home, fallback: 'environment-value', emptyEnvFallback: '' },
        encoding: 'utf8'
    });
    t.after(() => fs.rmSync(home, { recursive: true, force: true }));
    assert.equal(result.status, 0, result.stderr);
    const values = JSON.parse(result.stdout);
    assert.equal(values.prompt.organizationId, 'global-org');
    assert.equal(values.prompt.host, 'global.example');
    assert.equal(values.prompt.fallback, 'environment-value');
    assert.equal(values.prompt.emptyEnvFallback, 'global-after-empty-env');
    assert.equal(values.organizationId, 'global-org');
    assert.equal(values.host, 'global.example');
    assert.equal(values.fallback, 'environment-value');
    assert.equal(values.emptyEnvFallback, 'global-after-empty-env');
    assert.equal(values.localFalse, false);
    assert.equal(values.localZero, 0);
    assert.deepEqual(values.localEmptyArray, []);
    assert.equal(values.globalFalse, false);
    assert.equal(values.globalZero, 0);
    assert.deepEqual(values.globalEmptyArray, []);
});
