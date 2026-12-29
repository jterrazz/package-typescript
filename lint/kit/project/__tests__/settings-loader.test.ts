import { realpathSync } from 'node:fs';
import type { LoadHookSync, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { describe, expect, test } from 'vitest';

import { loadSettings } from '../settings-loader.js';

const path = import.meta.filename;
const { href } = pathToFileURL(realpathSync(path));

function reader(load: LoadHookSync, url: string, format: null | string) {
    return load(url, { conditions: ['node'], format, importAttributes: {} }, (target, context) => ({
        format: context?.format,
        source: target,
    }));
}

describe('settings-loader', () => {
    test('only an untyped settings URL receives the TypeScript module format', async () => {
        // Given - the settings with a freshness query, an explicit format and a different file
        const url = `${href}?mtime=27`;
        const sibling = `${href}.other.ts`;
        const seen: unknown[] = [];
        const register: typeof registerHooks = ({ load }) => {
            if (load !== undefined) {
                seen.push(
                    reader(load, url, null),
                    reader(load, href, 'commonjs-typescript'),
                    reader(load, sibling, null),
                );
            }

            return {
                deregister() {
                    seen.push('removed');
                },
            };
        };

        // When - the importer reads the settings
        await loadSettings(path, register, async () => {
            seen.push('loaded');
        });

        // Then - each URL is preserved and the hook ends with the import
        expect(seen).toStrictEqual([
            { format: 'module-typescript', source: url },
            { format: 'commonjs-typescript', source: href },
            { format: null, source: sibling },
            'loaded',
            'removed',
        ]);
    });

    test('a host without Node module hooks delegates to its own reader', async () => {
        // Given - a settings resource on a runtime such as Bun
        const settings = { kind: 'api', platform: 'bun' };

        // Then - no hook is installed or removed
        await expect(loadSettings(path, undefined, async () => settings)).resolves.toBe(settings);
    });
});
