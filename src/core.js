/********************************************************************************
 * Copyright (C) 2026 CoCreate and Contributors.
 *
 * Licensed under GNU AGPLv3.
 ********************************************************************************/

import { dotNotationToObject, getValueFromObject } from '@cocreate/utils';

// Compiled application defaults supplied through config.init().
let initializedDefaults = {};
// Cache stores for loaded local and global configuration files
let localConfigCache = {};
let globalConfigCache = {};

/**
 * Adapter holding environment-specific behaviors.
 * Injected statically by environment wrappers (Browser or Node/Deno Server adapters).
 */
let adapter = {
    isBrowser: false,
    getLocalStorageItem: (key) => null,
    setLocalStorageItem: (key, value) => { },
    removeLocalStorageItem: (key) => { },
    clearLocalStorage: () => { },
    loadRuntimeConfig: async () => ({}),
    setRuntimeConfig: async (key, value) => { },
    deleteRuntimeConfig: async (key) => { },
    clearRuntimeConfig: async () => { },
    flushRuntimeConfig: async () => { },
    getGlobalConfig: () => ({}),
    setGlobalConfig: (config) => { },
    getEnv: (key) => null,
    getGitBranch: async () => null,
    prompt: async (question) => "",
    loadConfig: async (filePath) => ({}),
    saveConfig: async (filePath, content) => { }
};

let browserInitializationPromise;
let browserInitializationComplete = false;
let runtimeMutationVersion = 0;
let runtimeClearVersion = 0;
const pendingRuntimeMutations = new Map();

/**
 * Registers the environment adapter context.
 * Called during boot by environment-specific wrapper scripts (e.g. browser.js, server.js).
 * 
 * @param {Object} envAdapter - Runtime adapter implementation object
 */
export function registerAdapter(envAdapter) {
    adapter = { ...adapter, ...envAdapter };
}

function mergeHydratedRuntime(target, runtimeConfig, startingVersion) {
    const changedSinceStart = path => [...pendingRuntimeMutations].some(([changedPath, version]) => {
        if (version <= startingVersion) return false;
        const changed = changedPath.replace(/\[(\d+)\]/g, '.$1');
        const hydrated = path.replace(/\[(\d+)\]/g, '.$1');
        return changed === hydrated || changed.startsWith(`${hydrated}.`) || hydrated.startsWith(`${changed}.`);
    });
    const merge = (value, prefix = '') => {
        for (const [key, child] of Object.entries(value)) {
            const path = prefix ? `${prefix}.${key}` : key;
            if (changedSinceStart(path)) continue;
            if (child && typeof child === 'object' && !Array.isArray(child) && Object.keys(child).length) {
                merge(child, path);
            } else {
                dotNotationToObject({ [path]: child }, target);
            }
        }
    };
    merge(runtimeConfig);
}

function mergeInitializedDefaults(target, defaults, prefix = '') {
    for (const [key, value] of Object.entries(defaults)) {
        const path = prefix ? `${prefix}.${key}` : key;

        if (value && typeof value === 'object' && !Array.isArray(value)) {
            const current = getValueFromObject(target, path);
            if (!Object.keys(value).length) {
                if (!current || typeof current !== 'object' || Array.isArray(current)) {
                    dotNotationToObject({ [path]: {} }, target);
                }
            } else {
                mergeInitializedDefaults(target, value, path);
            }
        } else {
            dotNotationToObject({ [path]: value }, target);
        }
    }
    return target;
}

/**
 * Initializes Config with compiled application defaults.
 * Repeated calls merge values without replacing existing defaults or runtime state.
 *
 * @param {Object} [defaults={}] - Application defaults, including nested or dot-notation values.
 * @returns {Object} Config API for chaining
 */
export function init(defaults = {}) {
    if (defaults && typeof defaults === 'object' && !Array.isArray(defaults)) {
        mergeInitializedDefaults(initializedDefaults, defaults);
    }
    if (!adapter.isBrowser) return configAPI;
    if (browserInitializationComplete) {
        return adapter.flushRuntimeConfig().then(() => configAPI);
    }
    if (browserInitializationPromise) return browserInitializationPromise;

    const startingMutationVersion = runtimeMutationVersion;
    browserInitializationPromise = (async () => {
        await adapter.flushRuntimeConfig();
        const runtimeConfig = await adapter.loadRuntimeConfig();
        const clearedDuringHydration = runtimeClearVersion > startingMutationVersion;

        if (!clearedDuringHydration) {
            if (runtimeConfig && typeof runtimeConfig === 'object' && !Array.isArray(runtimeConfig)) {
                mergeHydratedRuntime(localConfigCache, runtimeConfig, startingMutationVersion);
            }
        }

        await adapter.flushRuntimeConfig();
        browserInitializationComplete = true;
        pendingRuntimeMutations.clear();
        return configAPI;
    })().catch((error) => {
        browserInitializationPromise = undefined;
        browserInitializationComplete = false;
        throw error;
    });

    return browserInitializationPromise;
}

function trackRuntimeMutation(key, clear = false) {
    const version = ++runtimeMutationVersion;
    if (clear) runtimeClearVersion = version;
    else if (!browserInitializationComplete) pendingRuntimeMutations.set(key, version);
}

const isSetValue = value => value !== undefined && value !== null && value !== '';
const isPresentValue = value => value !== undefined && value !== null;
const missingConfigValue = Symbol('missing config value');

function readManualOverride(key) {
    const storedValue = adapter.getLocalStorageItem(key);
    if (storedValue === null || storedValue === undefined) return { found: false, value: undefined };
    if (typeof storedValue !== 'string') return { found: true, value: storedValue };
    try {
        const value = JSON.parse(storedValue);
        return value === null ? { found: false, value: undefined } : { found: true, value };
    } catch {
        return { found: true, value: storedValue };
    }
}

function isConfigObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value) &&
        Object.prototype.toString.call(value) === '[object Object]';
}

function getLegacyConfig() {
    if (!adapter.isBrowser) return globalConfigCache;
    const windowConfig = adapter.getGlobalConfig();
    return windowConfig === undefined || windowConfig === null ? globalConfigCache : windowConfig;
}

function cloneConfigValue(value, seen = new WeakMap()) {
    if (!value || typeof value !== 'object') return value;
    if (typeof structuredClone === 'function') {
        try {
            return structuredClone(value);
        } catch {
            // Keep a defensive fallback for values that cannot be cloned natively.
        }
    }
    if (seen.has(value)) return seen.get(value);
    const copy = Array.isArray(value) ? [] : {};
    seen.set(value, copy);
    for (const key of Object.keys(value)) copy[key] = cloneConfigValue(value[key], seen);
    return copy;
}

function mergeConfigPath(target, path, value) {
    const parts = path.split('.');
    if (parts.includes('__proto__')) return;
    let parent = target;
    for (const part of parts.slice(0, -1)) {
        if (!parent[part] || typeof parent[part] !== 'object' || Array.isArray(parent[part])) parent[part] = {};
        parent = parent[part];
    }
    const key = parts.at(-1);
    if (isConfigObject(value)) {
        if (!parent[key] || typeof parent[key] !== 'object' || Array.isArray(parent[key])) parent[key] = {};
        mergeConfigObject(parent[key], value);
    } else {
        parent[key] = cloneConfigValue(value);
    }
}

function mergeConfigObject(target, source, prefix = '') {
    if (!source || typeof source !== 'object' || Array.isArray(source)) return target;
    for (const [key, value] of Object.entries(source)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (path === '__proto__' || path.split('.').includes('__proto__') ||
            path === 'localSocketMessage' || path.startsWith('localSocketMessage.') || value === null || value === undefined) continue;
        if (isConfigObject(value)) {
            if (!Object.keys(value).length) mergeConfigPath(target, path, value);
            else mergeConfigObject(target, value, path);
        } else {
            mergeConfigPath(target, path, value);
        }
    }
    return target;
}

function collectConfigPaths(source, paths = new Set(), prefix = '') {
    if (!source || typeof source !== 'object' || Array.isArray(source)) return paths;
    for (const [key, value] of Object.entries(source)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (path === '__proto__' || path.split('.').includes('__proto__') ||
            path === 'localSocketMessage' || path.startsWith('localSocketMessage.')) continue;
        paths.add(path);
        if (isConfigObject(value)) collectConfigPaths(value, paths, path);
    }
    return paths;
}

function getEffectiveConfig() {
    const legacyConfig = getLegacyConfig() || {};
    const snapshot = {};
    mergeConfigObject(snapshot, initializedDefaults);
    mergeConfigObject(snapshot, legacyConfig);
    mergeConfigObject(snapshot, localConfigCache);

    const knownPaths = new Set();
    collectConfigPaths(initializedDefaults, knownPaths);
    collectConfigPaths(legacyConfig, knownPaths);
    collectConfigPaths(localConfigCache, knownPaths);
    for (const path of knownPaths) {
        const override = readManualOverride(path);
        if (override.found) mergeConfigPath(snapshot, path, override.value);
    }
    return snapshot;
}

function readSourcePath(source, path) {
    const value = readSourceValue(source, path);
    return value === missingConfigValue
        ? { found: false, value: undefined }
        : { found: true, value };
}

function readSourceValue(source, path) {
    if (!path.includes('.') && !path.includes('[')) {
        if (!source || !Object.hasOwn(source, path)) return missingConfigValue;
        const value = source[path];
        return value === undefined || value === null ? missingConfigValue : value;
    }
    const nestedValue = getValueFromObject(source, path);
    if (nestedValue !== undefined && nestedValue !== null) return nestedValue;
    if (source && Object.hasOwn(source, path)) {
        const value = source[path];
        if (value !== undefined && value !== null) return value;
    }
    return missingConfigValue;
}

function pathPrefixes(path) {
    const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.');
    return parts.map((_, index) => parts.slice(0, index + 1).join('.'));
}

function mergeResolvedValue(current, value, source) {
    if (value === undefined || value === null) return current;
    if (isConfigObject(value)) {
        if (!current.found || !isConfigObject(current.value)) {
            return { found: true, value: cloneConfigValue(value), source };
        }
        const merged = cloneConfigValue(current.value);
        mergeConfigObject(merged, value);
        return { found: true, value: merged, source };
    }
    return { found: true, value: cloneConfigValue(value), source };
}

function applySourcePath(current, sourceObject, path, source) {
    const prefixes = pathPrefixes(path);
    for (const ancestorPath of prefixes.slice(0, -1)) {
        const ancestor = readSourcePath(sourceObject, ancestorPath);
        if (ancestor.found && !isConfigObject(ancestor.value)) {
            current = { found: false, value: undefined, source };
        }
    }

    const exact = readSourcePath(sourceObject, path);
    if (exact.found) current = mergeResolvedValue(current, exact.value, source);

    if (source !== 'legacy') return current;
    const dottedPrefix = `${path}.`;
    for (const sourceKey of Object.keys(sourceObject || {})) {
        if (!sourceKey.startsWith(dottedPrefix)) continue;
        if (!current.found || !isConfigObject(current.value)) {
            current = { found: true, value: {}, source };
        } else {
            current = { ...current, value: cloneConfigValue(current.value), source };
        }
        mergeConfigPath(current.value, sourceKey.slice(dottedPrefix.length), sourceObject[sourceKey]);
    }
    return current;
}

function valueWithinPath(value, path) {
    let current = value;
    const parts = path.replace(/\[(\d+)\]/g, '.$1').split('.');
    for (let index = 0; index < parts.length; index++) {
        if (current == null || (typeof current !== 'object' && typeof current !== 'function')) {
            return { found: false, blocked: true, value: undefined };
        }
        if (!Object.hasOwn(current, parts[index])) return { found: false, blocked: false, value: undefined };
        current = current[parts[index]];
        if ((current === undefined || current === null) && index < parts.length - 1) {
            return { found: false, blocked: true, value: undefined };
        }
    }
    return { found: current !== undefined && current !== null, blocked: false, value: current };
}

function collectSubtreePaths(source, path, paths) {
    const subtree = readSourcePath(source, path);
    if (subtree.found && isConfigObject(subtree.value)) collectConfigPaths(subtree.value, paths, path);
    const dottedPrefix = `${path}.`;
    for (const key of Object.keys(source || {})) {
        if (!key.startsWith(dottedPrefix)) continue;
        paths.add(key);
        if (isConfigObject(source[key])) collectConfigPaths(source[key], paths, key);
    }
}

function resolveBrowserObjectPath(path, includeDefaults = true, includeManual = true) {
    const legacyConfig = getLegacyConfig() || {};
    const sources = [
        ...(includeDefaults ? [[initializedDefaults, 'default']] : []),
        [legacyConfig, 'legacy'],
        [localConfigCache, 'runtime']
    ];
    let resolved = { found: false, value: undefined };
    let hasObjectSubtree = false;
    for (const [sourceObject, source] of sources) {
        const exact = readSourcePath(sourceObject, path);
        if (exact.found && isConfigObject(exact.value)) hasObjectSubtree = true;
        resolved = applySourcePath(resolved, sourceObject, path, source);
        if (resolved.found && isConfigObject(resolved.value)) hasObjectSubtree = true;
    }

    if (includeManual) {
        const prefixes = pathPrefixes(path);
        for (const ancestorPath of prefixes.slice(0, -1)) {
            const override = readManualOverride(ancestorPath);
            if (!override.found) continue;
            const value = override.value;
            if (!isConfigObject(value) && !Array.isArray(value)) {
                resolved = { found: false, value: undefined, source: 'manual' };
                continue;
            }
            const nested = valueWithinPath(value, path.slice(ancestorPath.length + 1));
            if (nested.blocked) resolved = { found: false, value: undefined, source: 'manual' };
            else if (nested.found) resolved = mergeResolvedValue(resolved, nested.value, 'manual');
            else if (Array.isArray(value)) resolved = { found: false, value: undefined, source: 'manual' };
        }

        const exactOverride = readManualOverride(path);
        if (exactOverride.found) resolved = mergeResolvedValue(resolved, exactOverride.value, 'manual');

        if (hasObjectSubtree) {
            const relevantPaths = new Set();
            for (const [sourceObject] of sources) collectSubtreePaths(sourceObject, path, relevantPaths);
            for (const candidatePath of [...relevantPaths]
                .filter(candidate => candidate.startsWith(`${path}.`))
                .sort((left, right) => left.split('.').length - right.split('.').length)) {
                const override = readManualOverride(candidatePath);
                if (!override.found) continue;
                if (!resolved.found || !isConfigObject(resolved.value)) {
                    resolved = { found: true, value: {}, source: 'manual' };
                } else {
                    resolved = { ...resolved, value: cloneConfigValue(resolved.value), source: 'manual' };
                }
                mergeConfigPath(resolved.value, candidatePath.slice(path.length + 1), override.value);
            }
        }
    }
    return resolved;
}

/** Resolve scalar paths directly and construct only the requested subtree for objects. */
function resolveBrowserPath(path, includeDefaults = true, includeManual = true) {
    return resolveBrowserScalarPath(path, includeDefaults, includeManual) ||
        resolveBrowserObjectPath(path, includeDefaults, includeManual);
}

function resolveBrowserScalarPath(path, includeDefaults, includeManual) {
    if (path.includes('[')) return undefined;
    const sources = [
        ...(includeDefaults ? [[initializedDefaults, 'default']] : []),
        [getLegacyConfig() || {}, 'legacy'],
        [localConfigCache, 'runtime']
    ];
    let resolved = { found: false, value: undefined };

    for (const [source, name] of sources) {
        for (let index = path.indexOf('.'); index !== -1; index = path.indexOf('.', index + 1)) {
            const ancestor = readSourceValue(source, path.slice(0, index));
            if (ancestor !== missingConfigValue && !isConfigObject(ancestor)) {
                resolved = { found: false, value: undefined };
            }
        }
        const exact = readSourceValue(source, path);
        if (exact !== missingConfigValue) {
            if (isConfigObject(exact)) return undefined;
            resolved = { found: true, value: exact, source: name };
        } else if (!path.includes('.') && name === 'legacy' &&
            getValueFromObject(localConfigCache, path) === undefined &&
            getValueFromObject(initializedDefaults, path) === undefined &&
            Object.keys(source).some(key => key.startsWith(`${path}.`))) {
            return undefined;
        }
    }

    if (includeManual) {
        for (let index = path.indexOf('.'); index !== -1; index = path.indexOf('.', index + 1)) {
            const ancestor = readManualOverride(path.slice(0, index));
            if (!ancestor.found) continue;
            if (!isConfigObject(ancestor.value) && !Array.isArray(ancestor.value)) {
                resolved = { found: false, value: undefined };
                continue;
            }
            const nested = valueWithinPath(ancestor.value, path.slice(index + 1));
            if (nested.blocked) resolved = { found: false, value: undefined };
            else if (nested.found) {
                if (isConfigObject(nested.value)) return undefined;
                resolved = { found: true, value: nested.value, source: 'manual' };
            } else if (Array.isArray(ancestor.value)) resolved = { found: false, value: undefined };
        }

        const manual = readManualOverride(path);
        if (manual.found) {
            if (isConfigObject(manual.value)) return undefined;
            resolved = { ...manual, source: 'manual' };
        }
    }

    return resolved.found
        ? { ...resolved, value: cloneConfigValue(resolved.value) }
        : resolved;
}

function resolveConfigValue(key, includeEnvironment = true) {
    const localValue = getValueFromObject(localConfigCache, key);
    if (isSetValue(localValue)) return { found: true, value: localValue };

    const globalConfig = globalConfigCache;
    const globalValue = getValueFromObject(globalConfig, key);
    if (isSetValue(globalValue)) return { found: true, value: globalValue };

    if (includeEnvironment) {
        const environmentValue = adapter.isBrowser
            ? adapter.getLocalStorageItem(key)
            : adapter.getEnv(key);
        if (isSetValue(environmentValue)) return { found: true, value: environmentValue };
    }

    const defaultValue = getValueFromObject(initializedDefaults, key);
    if (isSetValue(defaultValue)) return { found: true, value: defaultValue };

    return { found: false, value: undefined };
}

async function resolvePromptValue(key, includeEnvironment = true) {
    if (adapter.isBrowser) {
        const resolved = resolveBrowserPath(key, false, includeEnvironment);
        if (!resolved.found) return { found: false, value: undefined };
        const value = await resolveValue(resolved.value);
        return isPresentValue(value)
            ? { found: true, value, source: resolved.source }
            : { found: false, value: undefined };
    }

    const localValue = getValueFromObject(localConfigCache, key);
    if (isSetValue(localValue)) {
        const value = await resolveValue(localValue);
        if (isSetValue(value)) return { found: true, value };
    }

    const globalConfig = globalConfigCache;
    const globalValue = getValueFromObject(globalConfig, key);
    if (isSetValue(globalValue)) {
        const value = await resolveValue(globalValue);
        if (isSetValue(value)) return { found: true, value };
    }

    if (includeEnvironment) {
        const environmentValue = adapter.isBrowser
            ? adapter.getLocalStorageItem(key)
            : adapter.getEnv(key);
        if (isSetValue(environmentValue)) {
            const value = await resolveValue(environmentValue);
            if (isSetValue(value)) return { found: true, value };
        }
    }

    return { found: false, value: undefined };
}

/**
 * Synchronously retrieves a configuration value by key. Browser calls without a
 * key return a detached snapshot of the complete effective configuration.
 * 
 * @param {string} key - Configuration key name
 * @returns {*} Configuration value, or null if not resolved
 */
export function get(key) {
    if (arguments.length === 0 && adapter.isBrowser) return getEffectiveConfig();
    if (!key || typeof key !== 'string') return null;
    if (adapter.isBrowser) {
        const resolved = resolveBrowserPath(key);
        return resolved.found ? resolved.value : null;
    }
    const resolved = resolveConfigValue(key);
    return resolved.found ? resolved.value : null;
}

/**
 * Synchronously sets a configuration key-value pair in memory and persistent storage adapters.
 * 
 * @param {string} key - Configuration key name
 * @param {*} value - Value to store
 * @returns {Object} API context for method chaining
 */
export function set(key, value) {
    if (adapter.isBrowser) {
        dotNotationToObject({ [key]: value }, localConfigCache);
        trackRuntimeMutation(key);
        // Socket uses this transient pointer to notify other tabs through the
        // browser storage event. Keep that compatibility signal out of Config's
        // normal persistence path.
        if (key === 'localSocketMessage') adapter.setLocalStorageItem(key, value);
        else adapter.setRuntimeConfig(key, value);
    } else {
        const globalConfig = adapter.getGlobalConfig() || {};
        const updatedGlobalConfig = dotNotationToObject({ [key]: value }, globalConfig);
        adapter.setGlobalConfig(updatedGlobalConfig);
        globalConfigCache = updatedGlobalConfig;
    }
    return configAPI;
}

/**
 * Deletes a configuration key from the active persisted scope.
 * 
 * @param {string} key - Configuration key name
 * @returns {Object} API context for method chaining
 */
export function del(key) {
    if (adapter.isBrowser) {
        const parts = key.split('.');
        const parent = parts.slice(0, -1).reduce((value, part) => value?.[part], localConfigCache);
        if (parent && typeof parent === 'object') delete parent[parts.at(-1)];
        const globalParts = key.split('.');
        const globalParent = globalParts.slice(0, -1).reduce((value, part) => value?.[part], globalConfigCache);
        if (globalParent && typeof globalParent === 'object') delete globalParent[globalParts.at(-1)];
        trackRuntimeMutation(key);
        adapter.deleteRuntimeConfig(key);
    } else {
        delete localConfigCache[key];
        delete globalConfigCache[key];
        const globalConfig = adapter.getGlobalConfig() || {};
        const parts = key.split('.');
        const parent = parts.slice(0, -1).reduce((value, part) => value?.[part], globalConfig);
        if (parent && typeof parent === 'object') delete parent[parts.at(-1)];
        adapter.setGlobalConfig(globalConfig);
        globalConfigCache = globalConfig;
    }
    return configAPI;
}

export const remove = del;

/**
 * Checks if a specific key exists inside the active configuration scope.
 * 
 * @param {string} key - Configuration key name
 * @returns {boolean} True if key exists and is non-null/non-undefined
 */
export function has(key) {
    const val = get(key);
    return val !== null && val !== undefined;
}

/**
 * Clears the active memory context and resets storage scopes.
 * 
 * @returns {Object} API context for method chaining
 */
export function clear() {
    localConfigCache = {};
    globalConfigCache = {};
    if (adapter.isBrowser) {
        trackRuntimeMutation('', true);
        pendingRuntimeMutations.clear();
        adapter.clearRuntimeConfig();
    }
    return configAPI;
}

/**
 * Helper to resolve dynamic configuration values (such as Git branch-specific mappings).
 * 
 * @param {*} val - Value or branch mapping object
 * @returns {Promise<*>} Resolved target value
 */
async function resolveValue(val) {
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
        return val;
    } else if (val && val.$branch) {
        const branch = await adapter.getGitBranch();
        return branch ? val.$branch[branch] : null;
    } else {
        return val;
    }
}

/**
 * Interactive setup routine (`prompt` / `request`).
 * Orchestrates user CLI prompts, choices, configuration file imports, and env variable synchronization.
 * 
 * @param {Object|string} [items] - Configuration structure or singular key to look up
 * @param {boolean} [env=true] - Synced environment options
 * @param {boolean} [globalSetting=true] - Sync back to global user config file (~/.cocreate/config.js)
 * @param {string} [configPath='CoCreate.config.js'] - Configuration file path
 * @returns {Promise<Object>} Resolved configuration object
 */
export async function prompt(items, env = true, globalSetting = true, configPath = 'CoCreate.config.js') {
    let localConfig = await adapter.loadConfig(configPath);
    let globalConfig = await adapter.getGlobalConfig();

    const runtimeConfig = localConfigCache;
    localConfigCache = adapter.isBrowser ? cloneConfigValue(localConfig || {}) : localConfig || {};
    if (adapter.isBrowser) mergeInitializedDefaults(localConfigCache, runtimeConfig);
    globalConfigCache = adapter.isBrowser ? cloneConfigValue(globalConfig || {}) : globalConfig || {};

    const filterEmptyValues = (obj) => {
        if (!obj || typeof obj !== 'object') return {};
        return Object.fromEntries(
            Object.entries(obj).filter(([_, val]) => {
                if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
                    return Object.keys(val).length > 0;
                } else if (Array.isArray(val)) {
                    return val.length > 0;
                } else {
                    return val !== '' && val !== undefined;
                }
            })
        );
    };

    let configData = {};
    let variables = {};
    async function processPromptItems(targetItems) {
        if (typeof targetItems === 'string') {
            targetItems = { [targetItems]: '' };
        }
        for (let key of Object.keys(targetItems)) {
            let { value, prompt: userPrompt, choices, variable, parse } = targetItems[key] || {};
            let persistValue = false;
            let manualOverride = false;

            const placeholders = key.match(/{{\s*([\w\W]+?)\s*}}/g);
            if (placeholders && placeholders.length) {
                for (let placeholder of placeholders) {
                    if (variables[placeholder]) {
                        key = key.replace(placeholder, variables[placeholder]);
                    }
                }
            }

            if (choices) {
                if (!userPrompt && userPrompt !== '') continue;

                let isAnswered = false;
                for (let choice of Object.keys(choices)) {
                    let isAnsweredChoice = true;
                    for (let choicekey of Object.keys(choices[choice])) {
                        const resolved = await resolvePromptValue(choicekey, env);
                        if (resolved.found) {
                            configData[choicekey] = resolved.value;
                        } else {
                            isAnsweredChoice = false;
                        }
                    }
                    if (isAnsweredChoice) {
                        isAnswered = true;
                    }
                }

                if (!isAnswered) {
                    const answer = await adapter.prompt(userPrompt || `${key}: `);
                    const choice = choices[answer];
                    if (choice) {
                        await processPromptItems(choice);
                    }
                }
            } else if (variable) {
                const resolved = await resolvePromptValue(key, env);
                let variableValue = resolved.found ? resolved.value : undefined;

                if (typeof variableValue === 'string') {
                    try {
                        variableValue = JSON.parse(variableValue);
                    } catch {
                        // Variable-backed values are expected to be objects. A
                        // plain string remains unresolved and falls through to
                        // the configured prompt/default below.
                    }
                }

                if (
                    variableValue &&
                    typeof variableValue === 'object' &&
                    !Array.isArray(variableValue) &&
                    Object.keys(variableValue).length
                ) {
                    configData[key] = variableValue;
                    variables[`{{${variable}}}`] = Object.keys(variableValue)[0];
                } else {
                    variables[`{{${variable}}}`] = value || await adapter.prompt(userPrompt || `${variable}: `);
                }
            } else {
                if (isSetValue(value)) {
                    configData[key] = value;
                    persistValue = globalSetting;
                } else {
                    const resolved = await resolvePromptValue(key, env);
                    if (resolved.found) {
                        configData[key] = await resolveValue(resolved.value);
                        manualOverride = adapter.isBrowser && resolved.source === 'manual';
                    } else if (userPrompt || userPrompt === '') {
                        configData[key] = await adapter.prompt(userPrompt || `${key}: `);
                        persistValue = globalSetting;
                    }
                }

                if (configData[key] !== undefined) {
                    // Parse before publishing through the selected persistence scope.
                    if (parse) configData[key] = parse(configData[key]);
                    if ((adapter.isBrowser && !manualOverride) || persistValue) set(key, configData[key]);
                }
            }
        }
    }

    if (items) {
        await processPromptItems(items);

    } else {
        configData = {
            ...filterEmptyValues(globalConfigCache),
            ...filterEmptyValues(localConfigCache)
        };

        for (const [key, value] of Object.entries(configData)) {
            if (adapter.isBrowser) set(key, value);
        }
    }

    configData = dotNotationToObject(configData);
    return configData;
}

export const request = prompt;

const isWildcard = value => value === undefined || value === null || value === "default" || value === "*";

function targetRank(docTarget, currentTargetIds = []) {
    if (isWildcard(docTarget)) return 0;
    const targets = Array.isArray(docTarget) ? docTarget : [docTarget];
    if (targets.some(isWildcard)) return 0;
    const targetIndex = currentTargetIds.findIndex(id => targets.includes(id));
    if (targetIndex < 0) return -1;
    // Earlier IDs are canonical (for example server.id); later IDs are aliases.
    return Math.max(1, currentTargetIds.length - targetIndex);
}

/**
 * Utility to merge multiple micro-configuration documents matching target scope rules.
 * Configuration paths and merge behavior are defined entirely by each document's
 * config object. Dot-notation paths create nested objects, `path[]` appends to an
 * array, and ordinary paths replace the existing value.
 * 
 * @param {Array<Object>} docs - List of micro-configuration documents
 * @param {Object} [scope] - Runtime target scope ({ cluster, server, worker })
 * @returns {Object} Consolidated operational configuration state
 */
function mergeConfigs(docs = [], scope = {}) {
    const consolidated = {};

    for (const doc of docs) {
        if (!doc || doc.enabled === false) continue;

        const matchesCluster = targetRank(doc.cluster, scope.cluster) >= 0;
        const matchesServer = targetRank(doc.server, scope.server) >= 0;
        const matchesWorker = targetRank(doc.worker, scope.worker) >= 0;

        if (matchesCluster && matchesServer && matchesWorker && doc.config) {
            dotNotationToObject(doc.config, consolidated);
        }
    }

    return consolidated;
}

function configSpecificity(doc, scope) {
    const cluster = targetRank(doc.cluster, scope.cluster);
    const server = targetRank(doc.server, scope.server);
    const worker = targetRank(doc.worker, scope.worker);
    if (cluster < 0 || server < 0 || worker < 0) return -1;
    return cluster * 2 + server * 8 + worker * 32;
}

/**
 * Loads enabled config records for a type from the initialized server's database,
 * matching wildcard and current cluster, server and worker scopes.
 * 
 * @param {string} type - Config record type to resolve
 * @returns {Promise<Object>} Consolidated runtime configuration state
 */
export async function query(type) {
    return queryForServer(type, null);
}

/** @private Bind a query to one composed server context. */
export async function queryForServer(type, serverContext) {
    if (typeof type !== 'string' || !type.trim()) return {};
    type = type.trim();

    const db = serverContext?.db;
    const organizationId = serverContext?.organizationId || serverContext?.uuid;
    const cluster = serverContext?.clusterId ? [serverContext.clusterId] : [];
    const server = [serverContext?.id, serverContext?.host].filter(Boolean);
    const worker = serverContext?.workerId == null ? [] : [serverContext.workerId];
    const scope = { cluster, server, worker };

    const execute = db?.execute ?? db?.send;
    if (!organizationId || typeof execute !== 'function') return {};

    const request = {
        execute: "db.object.read",
        array: "configs",
        organizationId,
        filter: {
            query: { enabled: true, type },
            sort: [{ key: "_id", direction: "asc" }]
        }
    };

    const response = await execute.call(db, request);
    const docs = (response?.data || response?.object || [])
        .filter(doc => configSpecificity(doc, scope) >= 0)
        .sort((a, b) => configSpecificity(a, scope) - configSpecificity(b, scope));
    return mergeConfigs(docs, scope);
}

// Bind configuration API methods directly to request/prompt function
request.prompt = prompt;
request.get = get;
request.set = set;
request.delete = del;
request.remove = del;
request.has = has;
request.clear = clear;
request.init = init;
request.query = query;
request.registerAdapter = registerAdapter;

export const configAPI = request;

export { del as delete };
export default configAPI;
