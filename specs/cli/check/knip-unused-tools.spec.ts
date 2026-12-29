import { directory } from '@jterrazz/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

import { onlyPasses } from '../__setup__/check-passes.js';
import { cli } from '../cli.specification.js';

describe('knip-unused-tools', () => {
    test('a package name or an installed executable alone cannot prove use', async () => {
        // Given - the project imports dummy and runs none of its tools
        const result = await cli
            .env(onlyPasses('knip'))
            .fixture(directory('./__fixtures__/knip/unused-tools/'))
            .prepare((workdir) => {
                const tool = join(workdir, 'node_modules', 'unused-script');
                mkdirSync(tool, { recursive: true });
                writeFileSync(
                    join(tool, 'package.json'),
                    JSON.stringify({ name: 'unused-script', version: '1.0.0', bin: './cli.js' }),
                );
                writeFileSync(join(tool, 'cli.js'), '#!/usr/bin/env node\n');
            })
            .exec('check');

        // Then - all eleven unused packages are reported, even the ones that look like plugins
        expect(result.exitCode).toBe(1);
        expect(result.stdout.text).toContain('Unused dependencies (4)');
        expect(result.stdout.text).toContain('Unused devDependencies (7)');
        const names = result.stdout.text.match(/^\S+(?=\s+package\.json:\d+:\d+)/gmu);
        expect(names?.toSorted((left, right) => left.localeCompare(right))).toStrictEqual([
            '@astrojs/check',
            '@dummy/unrelated',
            '@jterrazz/test',
            '@jterrazz/typescript',
            '@stryker-mutator/vitest-runner',
            'appium-xcuitest-driver',
            'dummy-plugin-never-loaded',
            'eslint-plugin-never-loaded',
            'unused-app',
            'unused-dev',
            'unused-script',
        ]);
    });
});
