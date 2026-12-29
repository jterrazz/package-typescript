import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { onlyPasses } from '../__setup__/check-passes.js';
import { cli } from '../cli.specification.js';

describe('knip-settings-files', () => {
    test('checks undeclared imports in both root and member settings', async () => {
        // Given - a workspace imports a different undeclared helper in each settings file
        const result = await cli
            .env(onlyPasses('knip'))
            .fixture(directory('./__fixtures__/knip/settings-files/'))
            .exec('check');

        // Then - every unused or undeclared dependency appears with its source location
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toMatch(`
             START  Running quality checks

             RUN  Knip (unused code)

            Unlisted dependencies (2)
            member-settings-helper  apps/tool/studio.config.ts:1:26
            root-settings-helper    studio.config.ts:1:26${' '.repeat(10)}
            ✗ Failed with exit code 1 ({{duration}})

             END  Finalizing quality checks

            ✗ Some checks failed, first Knip (unused code): Unlisted dependencies (2)
        `);
    });
});
