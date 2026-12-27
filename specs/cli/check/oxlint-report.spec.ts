import { directory } from '@jterrazz/test';
import { spawnSync } from 'node:child_process';
import { cpSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

import { temporaryDirectory } from '../../__setup__/temporary-directory.js';
import { onlyPasses } from '../__setup__/check-passes.js';
import { FORM_VARIABLES, formOnly } from '../__setup__/oxlint-forms.js';
import { cli } from '../cli.specification.js';

// invariant: the oracle is oxlint's own report over a copy of the same ground in the same environment.

const REPOSITORY = resolve(import.meta.dirname, '../../..');
const OXLINT = resolve(REPOSITORY, 'node_modules/.bin/oxlint');
const SHAPES = resolve(import.meta.dirname, '__fixtures__/oxlint-report');

const WARNING_LESSON =
    "found: a warn-severity diagnostic, which oxlint lists above · why: .studio/oxlint-suppressions.json holds errors alone, so no baseline can hold a warning down and it fails the pass on every run · fix: set the rule to `error` in the config that arms it, then fix the diagnostic or run 'typescript baseline' to record it · read: docs/reference/quality-checks.md#a-warning-is-a-diagnostic\n";

function oxlintAlone(form: Record<string, string>): string {
    const project = temporaryDirectory('spec-oxlint-report-');
    cpSync(SHAPES, project, { recursive: true });
    const kept = Object.entries(process.env).filter(
        ([variable]) => !FORM_VARIABLES.includes(variable),
    );
    const linted = spawnSync(
        OXLINT,
        ['--threads=1', '--type-aware', '--deny-warnings', 'index.ts', 'shapes.ts'],
        {
            cwd: project,
            encoding: 'utf8',
            env: {
                ...Object.fromEntries(kept),
                ...form,
                PATH: `${resolve(REPOSITORY, 'node_modules/.bin')}:${process.env.PATH ?? ''}`,
            },
        },
    );

    return linted.stdout;
}

// invariant: a run's duration is the one thing two runs of the same lint never share.
function timeless(text: string): string {
    return text.replaceAll(/Finished in \d+(?:ms|\.\d+s)/gu, 'Finished in <time>');
}

// invariant: on a GitHub runner the pass's report is the body of its fold, between the line that stops workflow commands and the token that resumes them.
function oxlintPassOf(stdout: string): string {
    const folded = /::stop-commands::(?<token>\S+)\n(?<body>[\s\S]*?)::\k<token>::\n/u.exec(stdout);
    if (folded?.groups?.body !== undefined) {
        return folded.groups.body;
    }
    const opened = stdout.slice(stdout.indexOf('Oxlint Check\n\n') + 'Oxlint Check\n\n'.length);

    return opened.slice(0, opened.lastIndexOf('\n', opened.indexOf('✗ Failed with exit code')) + 1);
}

describe('oxlint-report', () => {
    test.each([
        {
            form: {},
            marker: ',-[shapes.ts:',
            name: 'the framed report, where nothing forces colour',
        },
        {
            form: { FORCE_COLOR: '1' },
            marker: '╭─[',
            name: 'the framed report in colour, where FORCE_COLOR asks for it',
        },
        {
            form: { AI_AGENT: 'spec' },
            marker: 'shapes.ts:2:23: error eslint(no-dupe-keys)',
            name: 'one line per diagnostic, under an AI agent',
        },
        {
            form: { GITHUB_ACTIONS: 'true' },
            marker: '::error file=shapes.ts,',
            name: "workflow commands, on a GitHub runner, held inert in the pass's fold",
        },
    ])('prints what oxlint prints, in the form it picks — $name', async ({ form, marker }) => {
        // Given - a project whose one file breaks a rule of every frame shape, and oxlint's own report on it
        const expected = oxlintAlone(form);

        // When - the quality checks run there with the same single thread as oxlint's own report
        const result = await cli
            .env({ ...formOnly(form), ...onlyPasses('oxlint'), TYPESCRIPT_CAPACITY: 'cpus=1' })
            .fixture(directory('./__fixtures__/oxlint-report/'))
            .exec('check');

        // Then - the pass prints oxlint's own report, byte for byte but the run's duration, in the form this environment picks, and the lesson its warning owes
        expect(expected).toContain(marker);
        expect(timeless(oxlintPassOf(result.stdout.raw))).toBe(
            `${timeless(expected)}${WARNING_LESSON}`,
        );
    });

    // outside: a JS plugin records every oxlint process loading it in the file `RUNS_LOG` names, and nowhere without one.
    test.each([
        { held: false, name: 'a failing pass with no baseline to judge it' },
        { held: true, name: 'a pass the baseline holds' },
    ])('lints the project once, oxlint judging its own suppressions — $name', async ({ held }) => {
        // Given - a project whose oxlint config loads a plugin that counts the linter runs
        const project = cli
            .env({ RUNS_LOG: '$WORKDIR/runs.log' })
            .fixture(directory('./__fixtures__/oxlint-once/project/'));
        const counted = held
            ? project.fixture(directory('./__fixtures__/oxlint-once/held/'))
            : project;

        // When - the quality checks run there
        const result = await counted.exec('check');

        // Then - one oxlint process linted the project; the other loads of the config only printed it
        const runs = result.file('runs.log').content.split('\n');
        expect(runs.filter((run) => run.includes('--type-aware'))).toStrictEqual([
            expect.stringContaining('--type-aware --deny-warnings'),
        ]);
    });
});
