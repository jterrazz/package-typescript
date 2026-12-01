import { basename } from 'node:path';

import type { Finding } from '../../kit/checker/pass.js';
import { commandEntriesOf, commandPatternsOf } from '../../kit/project/command-entries.js';
import { importersOf } from '../../kit/project/importers.js';
import type { Resolved } from '../../kit/project/preset.js';
import { SETTINGS_FILE } from '../../kit/project/studio-config.js';
import { namesFinding } from './names.lessons.js';

export type DeclaredCommands = {
    cli: boolean;
    paths: readonly string[];
    patterns: readonly string[];
};

export const declaredCommandsOf = ({ declaration, sections }: Resolved): DeclaredCommands => ({
    cli: declaration?.kind === 'cli',
    paths: commandEntriesOf(sections.typescript ?? {}),
    patterns: commandPatternsOf(sections.typescript ?? {}),
});

const ENTRY_SUFFIX = '.bin.ts';

const commandFinding = (path: string, teaching: { fix: string; found: string }): Finding =>
    namesFinding('names/command-is-an-entry', path, teaching);

function entryFindings(
    command: string,
    { held, prefix, reader }: { held: boolean; prefix: string; reader: string | undefined },
): Finding[] {
    const settings = `${prefix}${SETTINGS_FILE}`;
    const path = `${prefix}${command}`;
    if (!held) {
        return [
            commandFinding(settings, {
                fix: 'write the path of the entry as the unit holds it, or delete the declaration',
                found: `\`${settings}\` declares the command \`${command}\` in \`typescript.commands\`, and the unit holds no such module`,
            }),
        ];
    }
    if (!basename(command).endsWith(ENTRY_SUFFIX)) {
        return [
            commandFinding(path, {
                fix: 'rename it `<command>.bin.ts`, for the command it starts, its declaration with it',
                found: `\`${path}\` is declared a command in \`typescript.commands\`, and is not named \`<command>.bin.ts\``,
            }),
        ];
    }
    if (reader !== undefined) {
        return [
            commandFinding(path, {
                fix: 'move what the two share into a module of its own, which the entry imports too',
                found: `\`${path}\` is declared a command in \`typescript.commands\`, and \`${prefix}${reader}\` imports it`,
            }),
        ];
    }

    return [];
}

// invariant: what a command's entry is spared, it is spared as the one module a program starts at: the unit is a cli, the module is named for its command, and no module imports it, so no code a second module runs is ever judged as an entry.
export function commandEntriesFindings(
    unit: string,
    {
        commands,
        files,
        prefix,
    }: { commands: DeclaredCommands; files: readonly string[]; prefix: string },
): Finding[] {
    const settings = `${prefix}${SETTINGS_FILE}`;
    if ([...commands.paths, ...commands.patterns].length === 0) {
        return [];
    }
    if (!commands.cli) {
        return [
            commandFinding(settings, {
                fix: "declare the unit `kind: 'cli'`, or delete `typescript.commands`",
                found: `\`${settings}\` declares a command in \`typescript.commands\`, and the unit is no cli`,
            }),
        ];
    }
    const tracked = new Set(files);
    const importers = importersOf(unit, files);

    return [
        ...commands.patterns.map((pattern) =>
            commandFinding(settings, {
                fix: 'name each entry by its own path, one key a command',
                found: `\`${settings}\` declares \`${pattern}\` in \`typescript.commands\`, which is a pattern and the path of no module`,
            }),
        ),
        ...commands.paths.flatMap((command) => {
            const [reader] = importers.get(command)?.keys() ?? [];

            return entryFindings(command, { held: tracked.has(command), prefix, reader });
        }),
    ];
}
