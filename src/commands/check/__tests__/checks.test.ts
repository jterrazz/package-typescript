import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { describe, expect, test, vi } from 'vitest';

import { inScratch } from '../../../../lint/kit/checker/ending.js';
import { withEnvironment } from '../../../../lint/kit/project/environment.js';
import { runChecks } from '../checks.js';
import { toolsOf } from '../passes/setup.js';

describe('checks', () => {
    test.each([
        { knip: 0, oxlint: 0 },
        { knip: 1, oxlint: undefined },
        { knip: undefined, oxlint: 1 },
        { knip: undefined, oxlint: undefined },
    ])(
        'publish — starts after the selected readers (Knip $knip, Oxlint $oxlint)',
        async ({ knip, oxlint }) => {
            // Given - a published library whose prepare step can replace the built files
            const driver = await import('../../../drivers/run.js');
            const terminal = await import('../../terminal.js');
            const calls: string[] = [];
            const tools = toolsOf();
            using output = vi.spyOn(terminal, 'print').mockReturnValue(undefined);
            using launch = vi
                .spyOn(driver, 'run')
                .mockImplementation(async (command, args, options) => {
                    if (typeof options?.stdout === 'object') {
                        writeFileSync(options.stdout.path, '');
                    }
                    if (command === tools.knip) {
                        calls.push('knip');

                        return knip ?? 0;
                    }
                    if (command === tools.oxlint) {
                        calls.push('oxlint');

                        return oxlint ?? 0;
                    }
                    calls.push(args[1] ?? '');

                    return 0;
                });

            // When - the checks run on the same files that packaging can rebuild
            const status = await inScratch(async (directory) => {
                writeFileSync(join(directory, 'package.json'), '{}');
                writeFileSync(
                    join(directory, 'studio.config.ts'),
                    "export default { kind: 'library', platform: 'node' };",
                );
                writeFileSync(join(directory, 'file.ts'), 'export const value = 1;');
                using cwd = vi.spyOn(process, 'cwd').mockReturnValue(directory);

                return await withEnvironment(
                    { GITHUB_ACTIONS: undefined },
                    async () =>
                        await runChecks(['--json'], {
                            fix: false,
                            selected: (name) =>
                                name === 'publish' ||
                                (name === 'knip' && knip !== undefined) ||
                                (name === 'oxlint' && oxlint !== undefined),
                        }),
                );
            });

            // Then - each selected reader has finished before the package is built, even after a finding
            expect(status).toBe(knip === 1 || oxlint === 1 ? 1 : 0);
            expect(calls.at(-1)).toBe('publish');
            expect(calls.toSorted()).toStrictEqual([
                ...(oxlint === undefined ? [] : ['baseline']),
                ...(knip === undefined ? [] : ['knip']),
                ...(oxlint === undefined ? [] : ['oxlint']),
                'publish',
            ]);
        },
    );
});
