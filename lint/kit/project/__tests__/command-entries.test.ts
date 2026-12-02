import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, onTestFinished, test } from 'vitest';

import { commandEntriesOf, commandFilesOf, commandPatternsOf } from '../command-entries.js';

describe('command entries', () => {
    test('commandFilesOf — only the literal paths that are files of the unit reach oxlint and knip, never a glob, an extglob, a folder or a path out of the unit', () => {
        // Given - a unit holding a command and a folder, and a section declaring those beside an extglob, a missing module, a path out of the unit and a pattern
        const base = mkdtempSync(join(tmpdir(), 'command-entries-'));
        onTestFinished(() => {
            rmSync(base, { force: true, recursive: true });
        });
        const root = join(base, 'unit');
        writeFileSync(join(base, 'outside.bin.ts'), '');
        mkdirSync(join(root, 'src/folder.bin.ts'), { recursive: true });
        writeFileSync(join(root, 'src/tool.bin.ts'), '');
        const section = {
            commands: {
                '../outside.bin.ts': 'out of the unit',
                '**/*.ts': 'a pattern',
                'src/@(tool|other).bin.ts': 'an extglob',
                'src/+(tool).bin.ts': 'an extglob',
                'src/folder.bin.ts': 'a folder',
                'src/missing.bin.ts': 'no such module',
                'src/tool.bin.ts': 'the command',
            },
        };

        // Then - the command alone; the names check still reads every literal key, and the patterns are the ones it refuses
        expect(commandFilesOf(section, root)).toStrictEqual(['src/tool.bin.ts']);
        expect(commandEntriesOf(section)).toHaveLength(6);
        expect(commandPatternsOf(section)).toStrictEqual(['**/*.ts']);
    });
});
