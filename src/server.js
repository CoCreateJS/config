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

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import { promisify } from 'node:util';
import { exec as childExec } from 'node:child_process';

import { configAPI, init as initializeDefaults, queryForServer, registerAdapter } from './core.js';

const exec = promisify(childExec);

/**
 * Retrieves the current active git branch name on the system.
 *
 * @returns {Promise<string|null>} The branch name, or null on error.
 * @private
 * @environment server
 */
async function getGitBranch() {
    try {
        const { stdout } = await exec('git branch --show-current');
        return stdout.trim();
    } catch {
        return null;
    }
}

/**
 * Prompts the CLI operator for input interactively using Node's standard readline module.
 *
 * @param {string} question - Question to print on stdout.
 * @returns {Promise<string>} User input response.
 * @private
 * @environment server
 */
async function cliPrompt(question) {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            rl.close();
            resolve(answer.trim());
        });
    });
}

/**
 * Binary-safe server configuration file loader. Bypasses static compiler
 * tree issues by parsing configuration files dynamically under a sandboxed function wrapper.
 *
 * @param {string} filePath - Absolute path to the config file on disk.
 * @returns {Promise<Object>} The parsed configuration object.
 * @private
 * @environment server
 */
function loadConfig(filePath) {
    try {
        const resolvedPath = path.resolve(process.cwd(), filePath);
        if (!fs.existsSync(resolvedPath)) return {};
        
        // Load, clean comments, and normalize script syntax for evaluation
        const content = fs.readFileSync(resolvedPath, 'utf8');
        const cleanContent = content.replace(/\/\*[\s\S]*?\*\/|([^\\:]|^)\/\/.*$/gm, '$1').trim();
        
        try {
            return JSON.parse(cleanContent);
        } catch {
            const script = cleanContent
                .replace(/export\s+default\s+/, 'return ')
                .replace(/module\.exports\s*=\s*/, 'return ');

            const fn = new Function('module', 'exports', script);
            const exports = {};
            const module = { exports };
            const result = fn(module, exports);
            
            return result || module.exports || {};
        }
    } catch (error) {
        console.error(`[@cocreate/config] Failed to load configuration at ${filePath}:`, error.message);
        return {};
    }
}

/**
 * Writes or updates global settings on the user's host filesystem safely.
 *
 * @param {string} filePath - Path to save the config.
 * @param {Object} content - The JSON payload to persist.
 * @private
 * @environment server
 */
function saveConfig(filePath, content) {
    try {
        const targetPath = path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath);
        const outputString = `export default ${JSON.stringify(content, null, 2)};\n`;
        fs.mkdirSync(path.dirname(targetPath), { recursive: true, mode: 0o700 });
        const temporaryPath = `${targetPath}.${process.pid || 'config'}.${Date.now()}.tmp`;
        fs.writeFileSync(temporaryPath, outputString, { encoding: 'utf8', mode: 0o600 });
        fs.chmodSync(temporaryPath, 0o600);
        fs.renameSync(temporaryPath, targetPath);
    } catch (error) {
        console.error(`[@cocreate/config] Failed to save configuration at ${filePath}:`, error.message);
    }
}

// Register standard Node.js server/Deno adapter capabilities
registerAdapter({
    isBrowser: false,
    getLocalStorageItem: () => null,
    setLocalStorageItem: () => {},
    removeLocalStorageItem: () => {},
    clearLocalStorage: () => {},

    getGlobalConfig: () => {
        const globalConfigPath = path.join(os.homedir(), '.cocreate', 'config.js');
        if (fs.existsSync(globalConfigPath)) return loadConfig(globalConfigPath);

        // Read the previous global location until it has been migrated.
        const legacyConfigPath = path.join(os.homedir(), 'CoCreate.config.js');
        return loadConfig(legacyConfigPath);
    },

    setGlobalConfig: (config) => {
        const globalConfigPath = path.join(os.homedir(), '.cocreate', 'config.js');
        saveConfig(globalConfigPath, config);
    },

    getEnv: (key) => {
        const value = process.env[key];
        if (value === undefined) return null;
        const first = value.trimStart()[0];
        if (first !== '{' && first !== '[') return value;
        try {
            const parsed = JSON.parse(value);
            return parsed !== null && typeof parsed === 'object' ? parsed : value;
        } catch {
            return value;
        }
    },

    getGitBranch,
    prompt: cliPrompt,
    loadConfig,
    saveConfig
});

/** Attach a server-bound Config API to a composing server. */
function init(server) {
    const isServerContext = server && typeof server === 'object' && (
        typeof server.db?.execute === 'function' ||
        typeof server.db?.send === 'function' ||
        (typeof server.on === 'function' && typeof server.emit === 'function')
    );
    if (!isServerContext) return initializeDefaults(server);

    const api = (...args) => configAPI(...args);
    Object.assign(api, configAPI);
    api.query = type => queryForServer(type, server);
    api.init = init;
    return api;
}

configAPI.init = init;

export default configAPI;

/**
 *
 * @name default
 * @kind member
 * @public
 * @environment server
 */

/**
 * A convenient chain handler allows user to chain multiple CoCreate components together. When one action is complete next one will start. The sequence goes untill all config completed. Grounded on Vanilla javascript, easily configured using HTML5 attributes and/or JavaScript API.
 *
 * @module config
 * @environment server
 */
