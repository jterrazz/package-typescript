// outside: Node loads the file as oxlint loads `oxlint.config.ts`, by a dynamic `import()`. Without
// `"type": "module"` Node warns while reparsing it as ESM, so the reader loads it with that warning off.

import { existsSync, realpathSync, statSync } from 'node:fs';
// outside: Bun has no `registerHooks`, and refuses to load a module that imports by name what is not there; read off the module, it is asked for only where Node reads a settings file.
import nodeModule, { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

import { isJsonObject, objectOf } from './json.js';
import { declaredDependencies } from './manifest.js';
import { resolveConfig } from './preset.js';
import type { BasePresets, Resolution } from './preset.js';

export const SETTINGS_FILE = 'studio.config.ts';

export const DEPENDENCY_CRUISER_CONFIGS = [
    '.dependency-cruiser.cjs',
    '.dependency-cruiser.js',
    '.dependency-cruiser.mjs',
];

const NOTHING_DECLARED = {};

function declaredOf(loaded: unknown): { declared: object; problem: null | string } {
    const settings = objectOf(loaded).default;

    return isJsonObject(settings)
        ? { declared: settings, problem: null }
        : {
              declared: NOTHING_DECLARED,
              problem:
                  'exports no settings object as its default: write `export default defineConfig({ ... })`',
          };
}

const messageOf = (error: unknown): string =>
    String(error instanceof Error ? error.message : error).split('\n')[0] ?? '';

const failed = (error: unknown): string => `does not load: ${messageOf(error)}`;

function resolvedFrom(
    read: { declared: object; problem: null | string },
    base: BasePresets,
): Resolution {
    const resolution = resolveConfig(read.declared, base);

    return read.problem === null ? resolution : { ...resolution, problem: read.problem };
}

const TYPELESS = 'MODULE_TYPELESS_PACKAGE_JSON';

const isTypeless = (option: unknown): boolean =>
    option === TYPELESS || (isJsonObject(option) && option.code === TYPELESS);

async function quietly(load: () => unknown): Promise<unknown> {
    const original: typeof process.emitWarning = Reflect.get(process, 'emitWarning');
    process.emitWarning = (warning: Error | string, ...rest: unknown[]): void => {
        if (!rest.some((option) => isTypeless(option))) {
            Reflect.apply(original, process, [warning, ...rest]);
        }
    };
    try {
        return await load();
    } finally {
        process.emitWarning = original;
    }
}

// invariant: a path beside the settings file and a name its own manifest maps are that repository's, never the toolchain's; an address names one place wherever it is asked from.
const isItsOwn = (specifier: string): boolean =>
    specifier.startsWith('.') || specifier.startsWith('#');

// outside: a repository with no `package.json` installs nothing: `npx` lays the presets its settings file imports beside the toolchain it runs, where Node never looks from that file. A project's own install answers for a project, so a dependency it forgot to declare still fails.
async function besideTheToolchain(path: string, load: () => Promise<unknown>): Promise<unknown> {
    if (existsSync(join(dirname(path), 'package.json'))) {
        return await load();
    }
    // outside: Node names a module's importer by its real path.
    const { href } = pathToFileURL(realpathSync(path));
    const hooks = nodeModule.registerHooks({
        resolve(specifier, context, nextResolve) {
            try {
                return nextResolve(specifier, context);
            } catch (error) {
                if (isItsOwn(specifier) || context.parentURL?.split('?')[0] !== href) {
                    throw error;
                }
                try {
                    return nextResolve(specifier, { ...context, parentURL: import.meta.url });
                } catch {
                    throw error;
                }
            }
        },
    });
    try {
        return await load();
    } finally {
        hooks.deregister();
    }
}

// invariant: a unit's base presets read the packages its own manifest declares.
const boundTo =
    (unit: string, base: BasePresets): BasePresets =>
    (declaration) =>
        base(declaration, declaredDependencies(unit));

export async function readConfig(unit: string, unbound: BasePresets): Promise<Resolution> {
    const base = boundTo(unit, unbound);
    const path = join(unit, SETTINGS_FILE);
    if (!existsSync(path)) {
        return resolveConfig(NOTHING_DECLARED, base);
    }
    try {
        // Stryker disable next-line StringLiteral: an empty import specifier fails the bundle every spec runs, so the mutant can reach no test
        const specifier = `${pathToFileURL(path).href}?mtime=${String(statSync(path).mtimeMs)}`;
        const loadedModule = await quietly(
            async () =>
                await besideTheToolchain(path, async () => (await import(specifier)) as unknown),
        );

        return resolvedFrom(declaredOf(loadedModule), base);
    } catch (error) {
        return { ...resolveConfig(NOTHING_DECLARED, base), problem: failed(error) };
    }
}

const loadModule = createRequire(import.meta.url);

const loaded = new Map<string, Resolution>();

// outside: for a reader that runs synchronously, as an oxlint rule does; Node loads a module once per process, and a file that appears later is still read.
export function readConfigSync(unit: string, unbound: BasePresets): Resolution {
    const base = boundTo(unit, unbound);
    const path = join(unit, SETTINGS_FILE);
    if (!existsSync(path)) {
        return resolveConfig(NOTHING_DECLARED, base);
    }
    const known = loaded.get(path);
    if (known !== undefined) {
        return known;
    }
    let config: Resolution;
    try {
        config = resolvedFrom(declaredOf(loadModule(path)), base);
    } catch (error) {
        config = { ...resolveConfig(NOTHING_DECLARED, base), problem: failed(error) };
    }
    loaded.set(path, config);

    return config;
}

/** The error the unit's settings file raises when loaded synchronously, as the oxlint rules load it; `null` when it loads, or when there is none. */
export async function synchronousLoadProblem(unit: string): Promise<null | string> {
    const path = join(unit, SETTINGS_FILE);
    if (!existsSync(path)) {
        return null;
    }
    try {
        await quietly(
            async () =>
                await besideTheToolchain(path, async () => (await loadModule(path)) as unknown),
        );

        return null;
    } catch (error) {
        return messageOf(error);
    }
}
