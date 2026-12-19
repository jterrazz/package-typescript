import { execFileSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';

import manifest from '../../../../package.json' with { type: 'json' };
import { tscBinary } from '../tsc.js';

describe('tsc', () => {
    test('tscBinary — runs the compiler shipped by the pinned tsrs package', () => {
        // Given - the toolchain's own compiler, alongside the JavaScript API's tsc
        const binary = tscBinary();

        // When - the compiler reports the TypeScript version it implements and its own
        const version = execFileSync(binary, ['--version'], { encoding: 'utf8' });

        // Then - the compiler is the one the manifest pins
        expect(binary).toMatch(/\/tsrs\/bin\/tsrs$/u);
        expect(version).toContain(`(tsrs ${manifest.dependencies.tsrs},`);
    });
});
