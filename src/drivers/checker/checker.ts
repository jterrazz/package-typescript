import process from 'node:process';
import { fileURLToPath } from 'node:url';

import type { PresetChecker } from '../../../lint/kit/project/preset.js';
import { run } from '../run.js';
import type { Stream } from '../run.js';

const checkerProgram = (): string => fileURLToPath(import.meta.resolve('#checker'));

export async function checker(
    pass: string,
    args: readonly string[],
    stdout: Stream,
    { stderr = 'stdout' }: { stderr?: 'stdout' | Stream } = {},
): Promise<number> {
    return await run(process.execPath, [checkerProgram(), pass, ...args], { stderr, stdout });
}

/** Runs the checks a preset brings, its module handed to the checker program. */
export async function presetChecker(
    { module }: PresetChecker,
    args: readonly string[],
    stdout: Stream,
): Promise<number> {
    return await run(process.execPath, [checkerProgram(), '--preset', module, ...args], {
        stderr: 'stdout',
        stdout,
    });
}
