/********************************************************************************
 * Copyright (C) 2026 CoCreate and Contributors.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 ********************************************************************************/

import { configAPI, registerAdapter } from './core.js';

let nativeLocalStorage = null;
try {
    if (typeof window !== 'undefined') nativeLocalStorage = window.localStorage;
} catch {
    // Storage may be unavailable in restricted browser contexts.
}

const databaseName = 'system';
const storeName = 'config';
let databasePromise;
let mutationQueue = Promise.resolve();
const persistenceErrors = [];

function containsStore(database, name) {
    return database.objectStoreNames.contains(name);
}

function openDatabaseRequest(version) {
    const indexedDB = globalThis.indexedDB;
    if (!indexedDB) return Promise.reject(new Error('IndexedDB is unavailable in this environment.'));

    return new Promise((resolve, reject) => {
        let settled = false;
        const request = version === undefined
            ? indexedDB.open(databaseName)
            : indexedDB.open(databaseName, version);
        const blockedTimer = setTimeout(() => {
            if (settled) return;
            settled = true;
            reject(new Error(`Timed out waiting to open IndexedDB database "${databaseName}".`));
        }, 3000);

        request.onupgradeneeded = () => {
            const database = request.result;
            if (!containsStore(database, storeName)) database.createObjectStore(storeName, { keyPath: 'key' });
        };
        request.onblocked = () => {
            // Existing contexts can temporarily block a schema upgrade. The
            // timeout above prevents initialization from waiting indefinitely.
        };
        request.onerror = () => {
            clearTimeout(blockedTimer);
            if (settled) return;
            settled = true;
            reject(request.error || new Error(`Unable to open IndexedDB database "${databaseName}".`));
        };
        request.onsuccess = () => {
            clearTimeout(blockedTimer);
            const database = request.result;
            if (settled) {
                database.close();
                return;
            }
            settled = true;
            resolve(database);
        };
    });
}

async function openDatabase() {
    let lastError;
    for (let attempt = 0; attempt < 4; attempt++) {
        const database = await openDatabaseRequest();
        if (containsStore(database, storeName)) {
            const transaction = database.transaction(storeName, 'readonly');
            const keyPath = transaction.objectStore(storeName).keyPath;
            if (keyPath !== 'key') {
                database.close();
                throw new Error(`IndexedDB "${databaseName}.${storeName}" has incompatible keyPath "${keyPath}"; expected "key".`);
            }
            database.onversionchange = () => {
                database.close();
                databasePromise = undefined;
            };
            return database;
        }

        const nextVersion = database.version + 1;
        database.close();
        try {
            const upgraded = await openDatabaseRequest(nextVersion);
            if (containsStore(upgraded, storeName)) {
                const keyPath = upgraded.transaction(storeName, 'readonly').objectStore(storeName).keyPath;
                if (keyPath !== 'key') {
                    upgraded.close();
                    throw new Error(`IndexedDB "${databaseName}.${storeName}" has incompatible keyPath "${keyPath}"; expected "key".`);
                }
                upgraded.onversionchange = () => {
                    upgraded.close();
                    databasePromise = undefined;
                };
                return upgraded;
            }
            upgraded.close();
            lastError = new Error(`IndexedDB store "${storeName}" was not created.`);
        } catch (error) {
            if (!['VersionError', 'AbortError'].includes(error?.name)) throw error;
            lastError = error;
        }
    }
    throw lastError || new Error(`Unable to initialize IndexedDB store "${storeName}".`);
}

function getDatabase() {
    if (!databasePromise) databasePromise = openDatabase().catch((error) => {
        databasePromise = undefined;
        throw error;
    });
    return databasePromise;
}

function runTransaction(mode, operation) {
    return getDatabase().then(database => new Promise((resolve, reject) => {
        let result;
        let requestError;
        let transaction;
        try {
            transaction = database.transaction(storeName, mode);
            result = operation(transaction.objectStore(storeName), value => { result = value; });
        } catch (error) {
            reject(error);
            return;
        }
        transaction.oncomplete = () => resolve(result);
        transaction.onerror = () => {
            requestError = transaction.error;
            reject(requestError || new Error('IndexedDB transaction failed.'));
        };
        transaction.onabort = () => reject(transaction.error || requestError || new Error('IndexedDB transaction was aborted.'));
    }));
}

function queueMutation(operation) {
    mutationQueue = mutationQueue.then(operation).catch((error) => {
        persistenceErrors.push(error);
        console.error('[@cocreate/config] IndexedDB persistence failed:', error);
    });
    return mutationQueue;
}

async function flushRuntimeConfig() {
    let pendingQueue;
    do {
        pendingQueue = mutationQueue;
        await pendingQueue;
    } while (pendingQueue !== mutationQueue);
    if (!persistenceErrors.length) return;
    const errors = persistenceErrors.splice(0, persistenceErrors.length);
    if (errors.length === 1) throw errors[0];
    throw new AggregateError(errors, 'One or more Config IndexedDB mutations failed.');
}

function requestValue(method, value) {
    return runTransaction('readonly', (objectStore, setResult) => {
        const request = value === undefined
            ? objectStore[method]()
            : objectStore[method](value);
        request.onsuccess = () => setResult(request.result);
        request.onerror = () => {};
    });
}

function removeNestedValue(value, path) {
    const parts = path.split('.');
    const parent = parts.slice(0, -1).reduce((current, part) => current?.[part], value);
    if (parent && typeof parent === 'object') delete parent[parts.at(-1)];
}

function deleteRuntimeConfig(key) {
    return queueMutation(() => runTransaction('readwrite', store => {
        const request = store.getAll();
        request.onsuccess = () => {
            for (const record of request.result || []) {
                if (typeof record.key !== 'string') continue;
                if (record.key === key || record.key.startsWith(`${key}.`)) {
                    store.delete(record.key);
                } else if (key.startsWith(`${record.key}.`) && record.value && typeof record.value === 'object' && !Array.isArray(record.value)) {
                    const value = cloneRecord(record.value);
                    removeNestedValue(value, key.slice(record.key.length + 1));
                    store.put({ key: record.key, value });
                }
            }
        };
        request.onerror = () => {};
    }));
}

function cloneRecord(value, seen = new WeakMap()) {
    if (!value || typeof value !== 'object') return value;
    if (seen.has(value)) return seen.get(value);
    const copy = Array.isArray(value) ? [] : {};
    seen.set(value, copy);
    for (const key of Object.keys(value)) copy[key] = cloneRecord(value[key], seen);
    return copy;
}

/**
 * Renders an interactive fallback HTML modal overlay in the browser
 * to handle real-time configurations or missing setup questions.
 *
 * @param {string} question - The prompt question to display.
 * @returns {Promise<string>} The user's input response.
 * @private
 * @environment client
 */
async function browserPrompt(question) {
    return new Promise((resolve) => {
        const container = document.createElement('div');
        container.innerHTML = `
            <div style="position:fixed;inset:0;background:rgba(15,23,42,0.6);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:999999;font-family:system-ui,-apple-system,sans-serif;">
                <div style="background:#ffffff;padding:24px;border-radius:12px;box-shadow:0 20px 25px -5px rgba(0,0,0,0.1);width:100%;max-width:360px;box-sizing:border-box;">
                    <div style="font-weight:600;font-size:16px;color:#1e293b;margin-bottom:12px;">${question}</div>
                    <input id="prompt-input" type="text" placeholder="Enter your response..." style="width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:6px;font-size:14px;outline:none;margin-bottom:16px;box-sizing:border-box;">
                    <button id="prompt-submit" style="width:100%;padding:10px;background:#2563eb;color:#ffffff;border:none;border-radius:6px;font-size:14px;font-weight:500;cursor:pointer;transition:background 0.15s ease;">Submit</button>
                </div>
            </div>
        `;
        document.body.appendChild(container);
        
        const input = container.querySelector('#prompt-input');
        const button = container.querySelector('#prompt-submit');
        
        input.focus();

        const submitValue = () => {
            const val = input.value.trim();
            container.remove();
            resolve(val);
        };

        button.addEventListener('click', submitValue);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') submitValue();
        });
    });
}

// Bind platform capabilities directly into the core adapter engine
registerAdapter({
    isBrowser: true,
    
    getLocalStorageItem: (key) => {
        return nativeLocalStorage ? nativeLocalStorage.getItem(key) : null;
    },
    
    setLocalStorageItem: (key, value) => {
        if (nativeLocalStorage) {
            nativeLocalStorage.setItem(key, value);
        }
    },
    
    removeLocalStorageItem: (key) => {
        if (nativeLocalStorage) {
            nativeLocalStorage.removeItem(key);
        }
    },
    
    clearLocalStorage: () => {
        if (nativeLocalStorage && typeof nativeLocalStorage.clear === 'function') {
            nativeLocalStorage.clear();
        }
    },

    loadRuntimeConfig: () => requestValue('getAll'),

    setRuntimeConfig: (key, value) => queueMutation(() => runTransaction('readwrite', store => store.put({ key, value }))),

    deleteRuntimeConfig,

    clearRuntimeConfig: () => queueMutation(() => runTransaction('readwrite', store => store.clear())),

    flushRuntimeConfig,

    getGlobalConfig: () => {
        return (typeof window !== 'undefined' && window.CoCreateConfig) || {};
    },

    setGlobalConfig: (config) => {
        if (typeof window !== 'undefined') {
            window.CoCreateConfig = config;
        }
    },

    getEnv: () => null,
    
    getGitBranch: async () => null,
    prompt: browserPrompt,
    
    loadConfig: async () => {
        return (typeof window !== 'undefined' && window.CoCreateConfig) || {};
    },
    
    saveConfig: async () => {}
});

export default configAPI;

/**
 *
 * @name default
 * @kind member
 * @public
 * @environment client
 */

/**
 * A convenient chain handler allows user to chain multiple CoCreate components together. When one action is complete next one will start. The sequence goes untill all config completed. Grounded on Vanilla javascript, easily configured using HTML5 attributes and/or JavaScript API.
 *
 * @module config
 * @environment client
 */
