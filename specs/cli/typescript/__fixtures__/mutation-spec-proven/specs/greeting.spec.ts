import { spawnSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';

describe('greeting', () => {
    test('greets the name it is given', () => {
        const run = spawnSync(process.execPath, ['dist/greeting.ts', 'ada'], { encoding: 'utf8' });

        expect(run.stdout).toBe('hello, ada\n');
    });
});
