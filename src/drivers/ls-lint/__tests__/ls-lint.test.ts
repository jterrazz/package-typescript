import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test, vi } from 'vitest';

import { lsLintBinary } from '../ls-lint.js';

describe('ls-lint', () => {
    test('the linked executable and the package manifest locate the same command', async () => {
        // Given - the package manager linked ls-lint
        const tools = await import('../../../../lint/kit/project/package-root.js');
        const selected = vi.spyOn(tools, 'installedBinary');

        // When - the driver selects its executable
        const program = lsLintBinary();
        const [request] = selected.mock.calls;
        if (request === undefined) {
            throw new Error('The driver never selected its package.');
        }
        const [name, manifest] = request;
        const installed = new URL('bin/cli.js', manifest());

        // Then - the package lookup would run the same file if the link were absent
        expect(name).toBe('ls-lint');
        expect(realpathSync(program)).toBe(realpathSync(fileURLToPath(installed)));
    });
});
