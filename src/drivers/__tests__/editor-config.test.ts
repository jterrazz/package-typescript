import { availableParallelism } from 'node:os';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { CAPACITY_VARIABLE } from '../../../lint/kit/project/capacity.js';
import { editorThreads } from '../editor-config.js';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('editor config', () => {
    test('editorThreads — only an explicit CPU count caps each tool, up to the available CPUs', () => {
        // Given - the same tool on gates with different budgets
        const available = availableParallelism();
        const limits = [
            undefined,
            '',
            'memory=4g',
            'cpus=zero',
            'memory=4g,cpus=1',
            `cpus=${String(available + 1)}`,
        ];

        // When - each gate starts the tool
        const threads = limits.map((limit) => {
            vi.stubEnv(CAPACITY_VARIABLE, limit);
            return editorThreads();
        });

        // Then - a missing or malformed CPU budget leaves the tool's own default intact
        expect(threads).toStrictEqual([
            [],
            [],
            [],
            [],
            ['--threads=1'],
            [`--threads=${String(available)}`],
        ]);
    });
});
