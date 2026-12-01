import { stringRecordOf } from './json.js';

// invariant: a command's entry writes to its terminal and decides its exit status, which is what its caller reads; the two rules stand on every other module of the unit.
export const COMMAND_ENTRY_RULES: Readonly<Record<string, 'off'>> = Object.freeze({
    'no-console': 'off',
    'unicorn/no-process-exit': 'off',
});

// invariant: a command is an entry by its declaration, a path of `typescript.commands` written with its reason; a name alone declares nothing.
export const commandEntriesOf = (section: Readonly<Record<string, unknown>>): string[] =>
    Object.keys(stringRecordOf(section.commands));
