import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { onlyPasses } from '../__setup__/check-passes.js';
import { cli } from '../cli.specification.js';

describe('knip-linked-tools', () => {
    test('checks the plugins Oxlint loads and a workspace beside the Vitest configuration', async () => {
        // Given - the project declares the tools but omits their plugin and configuration helper
        const result = await cli
            .env(onlyPasses('knip'))
            .fixture(directory('./__fixtures__/knip/linked-tools/'))
            .exec('check');

        // Then - each undeclared package is reported against the file loading it
        expect(result.exitCode).toBe(1);
        expect(result.stdout.text).toContain('Unlisted dependencies (2)');
        expect(result.stdout.text).toMatch(/@absent\/ox-plugin\s+oxlint\.config\.ts/u);
        expect(result.stdout.text).toMatch(/@absent\/workspace\s+vitest\.workspace\.ts/u);
    });
});
