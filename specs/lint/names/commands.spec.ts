import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { lint } from '../names-lint.specification.js';

describe('commands', () => {
    test('holds each command a cli declares to an entry it holds, named for its command, which no module imports, and a name alone declares none', async () => {
        // Given - a cli publishing one bin, declaring four commands (an entry nothing imports, a deleted one, a module under its own name, a module the entry imports), beside a module renamed `.bin` that nothing declares
        const result = await lint.fixture(directory('./__fixtures__/commands/')).run();

        // Then - the sound entry and the published bin pass, each other declaration is refused where it is wrong, and the renamed module is no bin
        expect(result.report).toMatch(`
            src/renamed.bin.ts:1:1  names(bin-is-published)
                found: \`src/renamed.bin.ts\` is named \`.bin\`, and builds no bin the package publishes
                why: A module named <command>.bin is the entry of a bin the package publishes under that command, or that entry's test.
                fix: name it for what it runs, or publish it: a bin in the manifest named for its command, built from it
                read: docs/reference/quality-checks.md#the-entry-grammar
            src/report.ts:1:1  names(command-is-an-entry)
                found: \`src/report.ts\` is declared a command in \`typescript.commands\`, and is not named \`<command>.bin.ts\`
                why: A command a cli declares in typescript.commands is a module of the unit named <command>.bin.ts, which no module imports.
                fix: rename it \`<command>.bin.ts\`, for the command it starts, its declaration with it
                read: docs/reference/quality-checks.md#the-entry-grammar
            src/shared/shared.bin.ts:1:1  names(command-is-an-entry)
                found: \`src/shared/shared.bin.ts\` is declared a command in \`typescript.commands\`, and \`src/engine/engine.bin.ts\` imports it
                why: A command a cli declares in typescript.commands is a module of the unit named <command>.bin.ts, which no module imports.
                fix: move what the two share into a module of its own, which the entry imports too
                read: docs/reference/quality-checks.md#the-entry-grammar
            studio.config.ts:1:1  names(command-is-an-entry)
                found: \`studio.config.ts\` declares the command \`src/gone.bin.ts\` in \`typescript.commands\`, and the unit holds no such module
                why: A command a cli declares in typescript.commands is a module of the unit named <command>.bin.ts, which no module imports.
                fix: write the path of the entry as the unit holds it, or delete the declaration
                read: docs/reference/quality-checks.md#the-entry-grammar
        `);
    });

    test('refuses a command declared by a pattern, which is the path of no module, beside one declared by its path', async () => {
        // Given - a cli declaring every module a command by one glob, and one entry by its path
        const result = await lint.fixture(directory('./__fixtures__/commands-by-pattern/')).run();

        // Then - the pattern is refused, in the settings file, and the entry named by its path passes
        expect(result.report).toMatch(`
            studio.config.ts:1:1  names(command-is-an-entry)
                found: \`studio.config.ts\` declares \`**/*.ts\` in \`typescript.commands\`, which is a pattern and the path of no module
                why: A command a cli declares in typescript.commands is a module of the unit named <command>.bin.ts, which no module imports.
                fix: name each entry by its own path, one key a command
                read: docs/reference/quality-checks.md#the-entry-grammar
        `);
    });

    test('refuses a command declared by a unit that is no cli', async () => {
        // Given - a library declaring one of its modules a command
        const result = await lint.fixture(directory('./__fixtures__/commands-off-a-cli/')).run();

        // Then - the declaration is refused, in the settings file
        expect(result.report).toMatch(`
            studio.config.ts:1:1  names(command-is-an-entry)
                found: \`studio.config.ts\` declares a command in \`typescript.commands\`, and the unit is no cli
                why: A command a cli declares in typescript.commands is a module of the unit named <command>.bin.ts, which no module imports.
                fix: declare the unit \`kind: 'cli'\`, or delete \`typescript.commands\`
                read: docs/reference/quality-checks.md#the-entry-grammar
        `);
    });
});
