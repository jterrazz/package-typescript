import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { CAPACITY_VARIABLE } from '../../../../lint/kit/project/capacity.js';
import { recordingTool } from '../../__tests__/recording-tool.fixtures.js';
import { fixedUnder, linted, suppressionsRecorded } from '../oxlint.js';

const backend = {
    backend: realpathSync(
        resolve(import.meta.dirname, '../../../../node_modules/tsrs/bin/tsrs-lint'),
    ),
    fast: '0',
};

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('oxlint', () => {
    test('a lint appends both streams of oxlint to the log another run already wrote', async () => {
        // Given - a log a run before this one wrote
        vi.stubEnv(CAPACITY_VARIABLE, 'memory=4g');
        const tool = recordingTool(true);
        const log = join(tool.directory, 'lint.log');
        writeFileSync(log, 'before\n');

        // When - oxlint lints
        await linted(tool.binary, ['--deny-warnings', 'src/a.ts'], log);

        // Then - its report follows what was there
        expect(readFileSync(log, 'utf8')).toBe('before\nprinted\nwarned\n');
        expect(tool.calls()).toStrictEqual([
            { ...backend, args: ['--deny-warnings', 'src/a.ts'], silent: false },
        ]);
    });

    test('a fix runs under the wrapper config, which oxlint is told not to lint', async () => {
        // Given - a wrapper config written beside the project
        vi.stubEnv(CAPACITY_VARIABLE, 'cpus=1');
        const tool = recordingTool(true);

        // When - the fixes are applied under it
        await fixedUnder(
            tool.binary,
            '/project/.fix-wrapper.json',
            ['src/a.ts'],
            join(tool.directory, 'fix.log'),
        );

        // Then - type-aware, fixing, configured by the wrapper and ignoring it
        expect(tool.calls()).toStrictEqual([
            {
                ...backend,
                args: [
                    '--threads=1',
                    '--type-aware',
                    '--fix',
                    '-c',
                    '/project/.fix-wrapper.json',
                    '--ignore-pattern',
                    '.fix-wrapper.json',
                    'src/a.ts',
                ],
                silent: false,
            },
        ]);
    });

    test('recording the suppressions suppresses every report, then prunes the ones no report needs, silently', async () => {
        // Given - the config's arguments and the targets
        vi.stubEnv(CAPACITY_VARIABLE, 'cpus=1,memory=4g');
        const tool = recordingTool(true);

        // When - the suppressions are recorded
        await suppressionsRecorded(tool.binary, ['-c', 'oxlint.config.ts'], ['src/a.ts']);

        // Then - two runs, in that order, printing nothing
        expect(tool.calls()).toStrictEqual(
            ['--suppress-all', '--prune-suppressions'].map((recording) => ({
                ...backend,
                args: [
                    '--threads=1',
                    '-c',
                    'oxlint.config.ts',
                    '--type-aware',
                    recording,
                    'src/a.ts',
                ],
                silent: true,
            })),
        );
    });
});
