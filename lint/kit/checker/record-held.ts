import { stdout } from 'node:process';

import { labelOf, writeSection } from '../baseline/baseline-file.js';
import { countsOf } from '../baseline/counts.js';
import { contextOf } from './checker.js';
import { readCommandLine } from './command-line.js';
import type { Finding, KitCommand } from './pass.js';

function explain(lines: readonly string[] = []): void {
    for (const line of lines) {
        stdout.write(`${line}\n`);
    }
}

/** The recording gesture of a contribution whose passes hold one section: each is run, and the section written from what they found. */
export const recordHeld: KitCommand = async (args, checker) => {
    const { base, held, passes } = checker;
    if (held === undefined) {
        return 0;
    }
    const findings: Finding[] = [];
    let root: string | undefined;
    for (const name of held.passes) {
        const pass = await passes[name]?.();
        const context = contextOf(readCommandLine(args, pass?.valued), base);
        const result = await pass?.check(context);
        // invariant: a pass that could not judge found nothing, and a section written from it would erase its debt.
        if (result?.failed === true) {
            explain(result.lines);

            return 1;
        }
        findings.push(...(result?.findings ?? []));
        ({ root } = context);
    }
    if (root === undefined) {
        return 0;
    }
    const counts = countsOf(findings);
    writeSection(root, held.section, counts);
    stdout.write(
        `${labelOf(held.section)} written: ${String(findings.length)} finding(s) across ${String(Object.keys(counts).length)} rule(s)\n`,
    );

    return 0;
};
