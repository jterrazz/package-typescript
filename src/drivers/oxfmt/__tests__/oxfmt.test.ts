import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { CAPACITY_VARIABLE } from '../../../../lint/kit/project/capacity.js';
import { recordingTool } from '../../__tests__/recording-tool.fixtures.js';
import { filesFormatted, formatted } from '../oxfmt.js';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('oxfmt', () => {
    test('formatting keeps the default thread count unless the gate names its CPUs, and tolerates unmatched paths on a subset', async () => {
        // Given - a log an earlier run left
        const tool = recordingTool();
        const log = join(tool.directory, 'format.log');
        writeFileSync(log, 'stale\n');

        // When - the whole project is formatted, then a subset under a one-CPU limit
        vi.stubEnv(CAPACITY_VARIABLE, undefined);
        await formatted(tool.binary, ['--check'], [], log);
        vi.stubEnv(CAPACITY_VARIABLE, 'memory=4g,cpus=1');
        await formatted(tool.binary, ['--check'], ['src/a.ts'], log);

        // Then - the flag only beside paths, and the log holds the last report alone
        expect(tool.calls()).toStrictEqual([
            { args: ['--check'], silent: false },
            {
                args: ['--threads=1', '--check', '--no-error-on-unmatched-pattern', 'src/a.ts'],
                silent: false,
            },
        ]);
        expect(readFileSync(log, 'utf8')).toBe('printed\nwarned\n');
    });

    test('formatting named files formats them alone, printing nothing', async () => {
        // Given - two files a command wrote under a one-CPU limit
        vi.stubEnv(CAPACITY_VARIABLE, 'cpus=1');
        const tool = recordingTool();

        // When - they are formatted
        await filesFormatted(tool.binary, ['-c', 'oxfmt.config.ts'], 'a.json', 'b.json');

        // Then - those files, silently
        expect(tool.calls()).toStrictEqual([
            {
                args: [
                    '--threads=1',
                    '-c',
                    'oxfmt.config.ts',
                    '--no-error-on-unmatched-pattern',
                    'a.json',
                    'b.json',
                ],
                silent: true,
            },
        ]);
    });
});
