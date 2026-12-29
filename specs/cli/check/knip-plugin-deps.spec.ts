import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { onlyPasses } from '../__setup__/check-passes.js';
import { cli } from '../cli.specification.js';

describe('knip-plugin-deps', () => {
    test('reports unused addons and plugins even when the parent is declared', async () => {
        // Given - only the parent package is imported
        const result = await cli
            .env(onlyPasses('knip'))
            .fixture(directory('./__fixtures__/knip/plugin-deps/'))
            .exec('check');

        // Then - every unused or undeclared dependency appears with its source location
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toMatch(`
             START  Running quality checks

             RUN  Knip (unused code)

            Unused dependencies (1)
            @hono/node-server  package.json:5:10
            Unused devDependencies (3)
            @types/hono               package.json:9:10${' '}
            @types/hono__node-server  package.json:10:10
            vitepress-plugin-llms     package.json:11:10
            ✗ Failed with exit code 1 ({{duration}})

             END  Finalizing quality checks

            ✗ Some checks failed, first Knip (unused code): Unused dependencies (1)
        `);
    });
});
