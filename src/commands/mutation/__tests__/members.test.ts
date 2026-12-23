import { describe, expect, test } from 'vitest';

import { memberRuns, unownedRange } from '../members.js';

describe('members', () => {
    test("memberRuns — measures every member with the root's --since, and none when the root names none", () => {
        // Given - two members, measured since a commit, then against HEAD
        const since = memberRuns(['apps/api', 'apps/kit'], {
            cold: false,
            ranges: undefined,
            since: 'main',
        });
        const head = memberRuns(['apps/api'], { cold: false, ranges: undefined, since: undefined });

        // Then - each member runs, carrying the commit when one was named
        expect([since, head]).toStrictEqual([
            [
                { args: ['--since', 'main'], member: 'apps/api' },
                { args: ['--since', 'main'], member: 'apps/kit' },
            ],
            [{ args: [], member: 'apps/api' }],
        ]);
    });

    test('memberRuns — hands each member the ranges that sit in it, named from its folder, and skips a member none names', () => {
        // Given - three ranges in one member, one in a member whose name another extends
        const runs = memberRuns(['apps/api', 'apps/api-gateway', 'apps/kit'], {
            cold: false,
            ranges: ['apps/api/src/a.ts:1-3', 'apps/api-gateway/src/b.ts', 'apps/api/src/c.ts:5-9'],
            since: 'main',
        });

        // Then - the ranges join in their member, a prefix never steals a sibling's, and the unnamed member is left out
        expect(runs).toStrictEqual([
            {
                args: ['--since', 'main', '--mutate', 'src/a.ts:1-3,src/c.ts:5-9'],
                member: 'apps/api',
            },
            { args: ['--since', 'main', '--mutate', 'src/b.ts'], member: 'apps/api-gateway' },
        ]);
    });

    test('memberRuns — hands a range to the deepest member holding it, a member’s files ending where a member it holds begins', () => {
        // Given - a member holding a member, and a range in each
        const runs = memberRuns(['core', 'core/extension/package'], {
            cold: false,
            ranges: ['core/kernel/a.ts:1-3', 'core/extension/package/src/b.ts'],
            since: undefined,
        });

        // Then - the outer member measures its own range alone, and the inner one its own, named from its folder
        expect(runs).toStrictEqual([
            { args: ['--mutate', 'kernel/a.ts:1-3'], member: 'core' },
            { args: ['--mutate', 'src/b.ts'], member: 'core/extension/package' },
        ]);
    });

    test('memberRuns — hands a cold start to every member, after the commit', () => {
        // Given - one member, measured cold since a commit
        const runs = memberRuns(['apps/api'], { cold: true, ranges: undefined, since: 'main' });

        // Then - the member is told both
        expect(runs).toStrictEqual([{ args: ['--since', 'main', '--cold'], member: 'apps/api' }]);
    });

    test('memberRuns — hands the report a person asked for to every member', () => {
        // Given - one member, measured with the HTML report asked
        const runs = memberRuns(['apps/api'], {
            cold: false,
            ranges: undefined,
            report: 'html',
            since: undefined,
        });

        // Then - the member writes it too
        expect(runs).toStrictEqual([{ args: ['--report', 'html'], member: 'apps/api' }]);
    });

    test('unownedRange — names the first range no member holds, and none when each sits in one', () => {
        // Given - two members, a member named as a prefix of another's folder
        const members = ['apps/api', 'apps/kit'];

        // Then - a range in a member is owned; one beside them, or under a longer name, is not
        expect([
            unownedRange(members, ['apps/api/src/a.ts:1-2', 'apps/kit/lint/b.ts']),
            unownedRange(members, ['apps/api/src/a.ts', 'apps/apis/src/a.ts', 'src/c.ts']),
        ]).toStrictEqual([undefined, 'apps/apis/src/a.ts']);
    });
});
