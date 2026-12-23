import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { cli } from '../packed-cli.specification.js';

const LESSON = 'found: g · why: w · fix: f · read: docs/a.md#b';

describe('rules', () => {
    test('the rules entry loads in a program Bun runs', async () => {
        // Given - a consumer's program writing one lesson with the kit
        const result = await cli
            .fixture(directory('./__fixtures__/consumer/'))
            .exec('bun run interpreted');

        // Then - the lesson: no module the entry reaches imports a name Bun does not have
        expect(result.exitCode).toBe(0);
        expect(result.stdout.text).toContain(LESSON);
    });

    test('the rules entry loads in a binary Bun compiled', async () => {
        // Given - the same program, compiled then started
        const result = await cli
            .fixture(directory('./__fixtures__/consumer/'))
            .exec('bun run compiled');

        // Then - the same lesson
        expect(result.exitCode).toBe(0);
        expect(result.stdout.text).toContain(LESSON);
    });
});
