import { statSync } from 'node:fs';
import { relative, resolve } from 'node:path';

import { stringRecordOf } from './json.js';

// invariant: a command's entry writes to its terminal and decides its exit status, which is what its caller reads; the two rules stand on every other module of the unit.
export const COMMAND_ENTRY_RULES: Readonly<Record<string, 'off'>> = Object.freeze({
    'no-console': 'off',
    'unicorn/no-process-exit': 'off',
});

// outside: oxlint and knip read a key handed to them as a glob, so `**/*.ts` would name every module of the unit.
const PATTERN = /[*?[\]{}!]/u;

const declaredOf = (section: Readonly<Record<string, unknown>>): string[] =>
    Object.keys(stringRecordOf(section.commands));

// invariant: a command is an entry by its declaration, the path of one module of `typescript.commands` written with its reason; a name alone declares nothing, and neither does a key written as a pattern.
export const commandEntriesOf = (section: Readonly<Record<string, unknown>>): string[] =>
    declaredOf(section).filter((key) => !PATTERN.test(key));

// invariant: what reaches oxlint and knip is a file of the unit, since both read a path as a glob and a syntax this module does not list (`@(a|b)`, `+(x)`) names no file.
const isFileOf = (root: string) => (key: string) => {
    const path = resolve(root, key);
    const inside = relative(root, path);
    if (inside.startsWith('..')) {
        return false;
    }
    try {
        return statSync(path).isFile();
    } catch {
        return false;
    }
};

/** The declared commands that are files of the unit, the only keys handed to oxlint and knip. */
export const commandFilesOf = (
    section: Readonly<Record<string, unknown>>,
    root: string,
): string[] => commandEntriesOf(section).filter(isFileOf(resolve(root)));

/** The keys of `typescript.commands` written as a pattern, which declare no command and are refused. */
export const commandPatternsOf = (section: Readonly<Record<string, unknown>>): string[] =>
    declaredOf(section).filter((key) => PATTERN.test(key));
