import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, test } from 'vitest';

import type { GateVerdict } from '../gate-verdict.js';
import { proofOf } from '../proof.js';
import { folder } from './proven.fixtures.js';

const PASS = { firstError: null, label: 'Mutation (module tests)', seconds: 2, status: 0 };
const MUTATION = {
    detected: 3,
    glue: {
        bar: 0.75,
        detected: 3,
        judged: 4,
        survivors: [
            {
                column: 1,
                file: 'a.ts',
                line: 2,
                mutator: 'EqualityOperator',
                replacement: 'false',
                report: 'a.json',
                role: 'glue',
            },
        ],
    },
    range: 'main',
    survivors: [],
    unrun: 0,
} satisfies NonNullable<GateVerdict['mutation']>;
const VERDICT = {
    command: 'mutation',
    head: null,
    mutation: MUTATION,
    passes: [PASS],
    status: 0,
} satisfies GateVerdict;
const ASKED = {
    args: [],
    inputs: { stage: 'mutation', scope: '' },
    key: 'key',
    stage: 'mutation',
} as const;

function saved(
    verdict: unknown,
    stage: 'check' | 'mutation' = 'mutation',
    file = join(folder(), 'proof.json'),
    scope = '',
): string {
    writeFileSync(
        file,
        JSON.stringify({
            ...ASKED,
            inputs: { stage, scope },
            stage,
            at: '2026-03-10T12:05:00Z',
            run: null,
            verdict,
            where: 'laptop',
        }),
    );
    return file;
}

function withMembers(project: string) {
    writeFileSync(join(project, 'package.json'), '{"workspaces":["a","b"]}');
    for (const member of ['a', 'b']) {
        mkdirSync(join(project, member));
        writeFileSync(join(project, member, 'package.json'), '{}');
    }
}

describe('proofOf', () => {
    test.each([
        { mutation: { ...MUTATION, unrun: 1 } },
        { mutation: { ...MUTATION, survivors: MUTATION.glue.survivors } },
        { mutation: { ...MUTATION, survivors: '' } },
        { mutation: { survivors: [], unrun: 0 } },
        { mutation: { ...MUTATION, range: undefined } },
        { mutation: { ...MUTATION, detected: 1 } },
        { mutation: { ...MUTATION, detected: 3.5 } },
        { mutation: { ...MUTATION, detected: Number.MAX_SAFE_INTEGER + 1 } },
        { mutation: { ...MUTATION, glue: null } },
        { mutation: { ...MUTATION, glue: { ...MUTATION.glue, judged: 7 } } },
        { mutation: { ...MUTATION, glue: { ...MUTATION.glue, survivors: '' } } },
        { mutation: { ...MUTATION, glue: { ...MUTATION.glue, detected: -1, judged: 0 } } },
        { mutation: { ...MUTATION, glue: { ...MUTATION.glue, bar: -0.01 } } },
        { mutation: { ...MUTATION, glue: { ...MUTATION.glue, bar: 1.01 } } },
        { passes: [{ ...PASS, label: '   ' }] },
        { passes: [{ ...PASS, seconds: -1 }] },
        { mutation: { ...MUTATION, glue: { ...MUTATION.glue, bar: 0.9 } } },
        {
            mutation: { ...MUTATION, glue: { ...MUTATION.glue, bar: 0.76 } },
            passes: [PASS, { ...PASS, label: 'Mutation (whole suite)' }],
        },
        {
            mutation: {
                ...MUTATION,
                glue: {
                    ...MUTATION.glue,
                    survivors: [{ ...MUTATION.glue.survivors[0], role: 'domain' }],
                },
            },
        },
        { mutation: { ...MUTATION, glue: { ...MUTATION.glue, survivors: [null] } } },
        { passes: [] },
        {
            passes: [],
            mutation: {
                ...MUTATION,
                glue: { ...MUTATION.glue, judged: 0, survivors: [], detected: 0 },
            },
        },
        {
            passes: [],
            mutation: {
                ...MUTATION,
                detected: 0,
                glue: { ...MUTATION.glue, detected: 0, judged: 1, bar: 0 },
            },
        },
        ...['file', 'report', 'mutator', 'replacement', 'line', 'column'].map((key) => ({
            mutation: {
                ...MUTATION,
                glue: {
                    ...MUTATION.glue,
                    survivors: [{ ...MUTATION.glue.survivors[0], [key]: undefined }],
                },
            },
        })),
        { mutation: null },
        {
            mutation: {
                ...MUTATION,
                glue: {
                    ...MUTATION.glue,
                    survivors: [{ ...MUTATION.glue.survivors[0], line: -1 }],
                },
            },
        },
        { mutation: { ...MUTATION, glue: { ...MUTATION.glue, judged: 5, bar: 0.6 } } },
        {
            mutation: {
                ...MUTATION,
                detected: 4,
                glue: { detected: 4, judged: 4, bar: 1.001, survivors: [] },
            },
        },
        { mutation: false },
        { mutation: undefined },
        { passes: [{ ...PASS, label: undefined }] },
        { passes: [{ ...PASS, seconds: undefined }] },
        { passes: [{ ...PASS, firstError: undefined }] },
        { passes: [PASS, { ...PASS, status: 1 }] },
    ])('contradictory or incomplete evidence is a miss (%#)', (change) => {
        // Given - the outer status stayed green
        const file = saved({ ...VERDICT, ...change });

        // When - the same inputs are asked for again
        const proof = proofOf(dirname(file), file, ASKED, false);

        // Then - the stage must run
        expect(proof).toBeUndefined();
    });

    test.each([
        [['a', 'b'], true, true],
        [['a', 'a'], false, false],
        [['a', 'b', 'a'], false, false],
        [['a', 'missing'], false, false],
        [['a'], false, false],
        [[], false, false],
        [['b', 'a'], false, false],
    ] as const)(
        'only actual workspace members can skip or combine measurements (%#)',
        (names, eligible, skipped) => {
            // Given - three of four at 75% plus one of one at 100%, with only the final bar retained
            const passes = names.map((label) => ({ ...PASS, label }));
            const glue = { ...MUTATION.glue, detected: 4, judged: 5, bar: 1 };
            const file = saved({
                ...VERDICT,
                passes,
                mutation: { ...MUTATION, detected: 4, glue },
            });
            const project = dirname(file);
            withMembers(project);

            // When - compare a measurement with a run whose members had no changes
            const measured = proofOf(project, file, ASKED, false);
            saved({ ...VERDICT, passes, mutation: null }, 'mutation', file);

            // Then - never apply the final member's bar to the sum
            expect(measured !== undefined).toBe(eligible);
            expect(proofOf(project, file, ASKED, false) !== undefined).toBe(skipped);
        },
    );

    test.each([
        ['a/src/x.ts', ['a'], true],
        ['a/src/x.ts', ['b'], false],
        ['a/src/x.ts', ['a', 'b'], false],
        ['a/src/x.ts', [], false],
        ['b/src/y.ts', ['b'], true],
        ['b/src/y.ts,a/src/x.ts', ['a', 'b'], true],
        ['a/src/x.ts,unlisted/y.ts', ['a'], false],
        ['no-match/y.ts', [], false],
    ] as const)('checks the members selected by a mutation range (%#)', (range, names, valid) => {
        // Given - the workspace contains two members, possibly with different thresholds
        const passes = names.map((label) => ({ ...PASS, label }));
        const file = saved({ ...VERDICT, passes });
        const project = dirname(file);
        withMembers(project);
        const asked = { ...ASKED, args: ['--mutate', range] };

        // When - compare a passing score, a failed combined threshold and a skipped run
        const measured = proofOf(project, file, asked, false);
        const glue = { ...MUTATION.glue, detected: 4, judged: 5, bar: 1 };
        saved(
            { ...VERDICT, passes, mutation: { ...MUTATION, detected: 4, glue } },
            'mutation',
            file,
        );
        const combined = proofOf(project, file, asked, false);
        saved({ ...VERDICT, passes, mutation: null }, 'mutation', file);
        const skipped = proofOf(project, file, asked, false);

        // Then - a combined score cannot erase a failing single member
        expect([measured, combined, skipped].map(Boolean)).toStrictEqual([
            valid,
            valid && names.length > 1,
            valid,
        ]);
    });

    test.each([
        ['config', [], false],
        ['config,names,secrets', ['Config (one file)'], false],
        ['config,names,secrets', ['Config (one file)', 'Names (tree)'], false],
        ['config,names,secrets', ['Config (one file)', 'Secrets (credentials)'], false],
        [
            'config,names,secrets',
            ['Config (one file)', 'Names (tree)', 'Secrets (credentials)'],
            true,
        ],
        ['names', ['Names (tree)'], true],
        ['secrets', ['Secrets (credentials)'], true],
        ['config,names', ['Names'], false],
        ['types,config', ['Config (one file)'], true],
        ['types,config', ['TypeScript Check'], false],
        ['publish', [], true],
    ] as const)('checks each mandatory pass in %s (%#)', (scope, labels, valid) => {
        // Given - the outer check is green even if its required pass has gone missing
        const passes = labels.map((label) => ({ ...PASS, label }));
        const file = saved(
            { ...VERDICT, command: 'check', mutation: null, passes },
            'check',
            undefined,
            scope,
        );
        const asked = { ...ASKED, inputs: { stage: 'check', scope }, stage: 'check' } as const;

        // Then - leave optional work optional
        expect(proofOf(dirname(file), file, asked, false) !== undefined).toBe(valid);
    });

    test('a check cannot reuse mutation evidence', () => {
        // Given - the outer command and key both match
        const file = saved({ ...VERDICT, command: 'check' }, 'check');

        // Then - only the mutation command produces the breakdown
        expect(
            proofOf(
                dirname(file),
                file,
                { ...ASKED, inputs: { stage: 'check', scope: '' }, stage: 'check' },
                false,
            ),
        ).toBeUndefined();
    });

    test('a duration outside the numeric range cannot be replayed', () => {
        // Given - an exponent that parses but does not fit in a number
        const file = saved(VERDICT);
        writeFileSync(file, readFileSync(file, 'utf8').replace('"seconds":2', '"seconds":1e400'));

        // Then - the next verdict would have lost this duration
        expect(proofOf(dirname(file), file, ASKED, false)).toBeUndefined();
    });

    test('a cold run also starts without a previous proof', () => {
        // Given - no earlier run created the file
        const file = join(folder(), 'absent.json');

        // Then - the caller can start the stage
        expect(proofOf(dirname(file), file, ASKED, true)).toBeUndefined();
    });

    test.each([
        VERDICT,
        {
            ...VERDICT,
            passes: [
                { ...PASS, seconds: 0 },
                { ...PASS, seconds: 0.1 },
            ],
            mutation: { ...MUTATION, glue: { ...MUTATION.glue, bar: 0.754 } },
        },
        {
            ...VERDICT,
            passes: [],
            mutation: {
                ...MUTATION,
                detected: 0,
                glue: { detected: 0, judged: 0, survivors: [], bar: 0 },
            },
        },
        {
            ...VERDICT,
            mutation: {
                ...MUTATION,
                glue: {
                    ...MUTATION.glue,
                    survivors: [
                        { ...MUTATION.glue.survivors[0], line: 0, column: 0, replacement: '' },
                    ],
                },
            },
        },
        {
            ...VERDICT,
            mutation: {
                ...MUTATION,
                detected: 0,
                glue: { detected: 0, judged: 0, survivors: [], bar: 0 },
            },
        },
        { ...VERDICT, passes: [], mutation: null },
    ])('a passing glue survivor or a stage with no work remains reusable (%#)', (verdict) => {
        // Given - a complete green verdict
        const file = saved(verdict);

        // When - the same inputs are asked for again
        const proof = proofOf(dirname(file), file, ASKED, false);

        // Then - the evidence is preserved
        expect(proof?.verdict).toStrictEqual(verdict);
    });
});
