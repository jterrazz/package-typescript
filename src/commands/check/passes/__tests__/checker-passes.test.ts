import { fileURLToPath } from 'node:url';
import { describe, expect, test, vi } from 'vitest';

import { logsIn } from '../../report/logs.js';
import { namesPass } from '../checker-passes.js';
import { toolsOf } from '../setup.js';

const selected = (name: string) => name === 'names';

describe('checker-passes', () => {
    test('namesPass — a different selection starts no names checker', async () => {
        // Given - a run restricted to another pass
        const processDriver = await import('../../../../drivers/run.js');
        using launch = vi.spyOn(processDriver, 'run').mockResolvedValue(0);

        // When - the launcher reaches the names pass
        const result = namesPass({
            fix: false,
            logs: logsIn('logs'),
            selected: (name) => name === 'knip',
            tools: toolsOf(),
        });

        // Then - the launcher returns no work and creates no child
        expect(result).toBeUndefined();
        expect(launch).not.toHaveBeenCalled();
    });

    test('namesPass — the checker receives its project and executable with all Node warnings enabled', async () => {
        // Given - a repository with its own ls-lint command
        const processDriver = await import('../../../../drivers/run.js');
        using launch = vi
            .spyOn(processDriver, 'run')
            .mockResolvedValueOnce(1)
            .mockResolvedValueOnce(0);
        const tools = { ...toolsOf(), lsLint: 'project tools/ls-lint' };
        const logs = logsIn('logs');

        // When - the same repository is checked and then fixed
        const check = namesPass({ fix: false, logs, selected, tools });
        const fix = namesPass({ fix: true, logs, selected, tools });

        // Then - only the fix gets a write flag and both capture diagnostics in the names log
        const command = fileURLToPath(import.meta.resolve('#checker'));
        const options = { stderr: 'stdout', stdout: { path: 'logs/names.log' } };
        expect([await check?.status, await fix?.status]).toStrictEqual([1, 0]);
        expect(launch.mock.calls).toStrictEqual([
            [process.execPath, [command, 'names', '.', '--ls-lint', tools.lsLint], options],
            [
                process.execPath,
                [command, 'names', '.', '--ls-lint', tools.lsLint, '--fix'],
                options,
            ],
        ]);
    });
});
