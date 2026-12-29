import { spawnSync } from 'node:child_process';
import { copyFileSync, lstatSync, mkdirSync, mkdtempDisposableSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { refusal } from '../catalogue/lesson.js';
import { objectOf } from '../project/json.js';

export type ToolRun = { missing?: boolean; output: string; ran: boolean; status: number };

export function runTool(
    name: string,
    binary: string,
    args: readonly string[],
    root: string,
): ToolRun {
    // Stryker disable next-line StringLiteral: the streams are read through a template, which decodes a buffer to the same text
    const run = spawnSync(binary, args, { cwd: root, encoding: 'utf8' });
    if (run.error !== undefined) {
        const line = refusal({
            fix:
                name === 'gitleaks'
                    ? 'make gitleaks executable on PATH and run the check again'
                    : `run 'npm install' so the ${name} @jterrazz/typescript pins is installed beside it, then run again`,
            found: `${name} could not be run: ${run.error.message}`,
            read: 'docs/reference/quality-checks.md#the-passes',
            why: `the pass hands the tree to ${name}, and a tool that never ran judged nothing`,
        });

        return {
            missing: objectOf(run.error).code === 'ENOENT',
            output: `${line}\n`,
            ran: false,
            status: 1,
        };
    }

    return {
        output: `${run.stdout}${run.stderr}`,
        ran: true,
        status: run.status ?? 1,
    };
}

/** What the tool prints on its stdout, and nothing where it cannot run or fails. */
export function toolOutput(binary: string, args: readonly string[], root: string): string {
    const run = spawnSync(binary, args, { cwd: root, encoding: 'utf8' });

    return run.status === 0 ? run.stdout : '';
}

// outside: gitleaks reads a directory, so the judged files are copied into one, each at the project's own path.
function stageFiles(root: string, files: readonly string[], staged: string): void {
    for (const path of files) {
        const source = join(root, path);
        if (lstatSync(source, { throwIfNoEntry: false })?.isFile() !== true) {
            continue;
        }
        mkdirSync(dirname(join(staged, path)), { recursive: true });
        copyFileSync(source, join(staged, path));
    }
}

export function runGitleaks(root: string, files: readonly string[]): null | ToolRun {
    using staged = mkdtempDisposableSync(join(tmpdir(), 'typescript-secrets-'));
    stageFiles(root, files, staged.path);
    const scan = runTool(
        'gitleaks',
        'gitleaks',
        ['dir', '.', '--no-banner', '--redact', '--exit-code', '1'],
        staged.path,
    );

    return scan.missing === true ? null : scan;
}
