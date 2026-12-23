import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, onTestFinished, test, vi } from 'vitest';

import type { Checker, PassResult } from '../pass.js';
import { recordHeld } from '../record-held.js';

function printed(): () => string {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    onTestFinished(() => {
        write.mockRestore();
    });

    return () => write.mock.calls.map(([text]) => String(text)).join('');
}

function projectHolding(baseline: string): string {
    const root = mkdtempSync(join(tmpdir(), 'record-held-'));
    onTestFinished(() => {
        rmSync(root, { force: true, recursive: true });
    });
    const path = join(root, '.studio/baseline.json');
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, baseline);

    return root;
}

const sectionsOf = (root: string): string =>
    readFileSync(join(root, '.studio/baseline.json'), 'utf8');

function checkerOf(results: Readonly<Record<string, PassResult>>, isHeld = true): Checker {
    return {
        base: () => [],
        ...(isHeld
            ? {
                  held: {
                      lower: 'fix',
                      passes: Object.keys(results),
                      read: 'docs/a.md#b',
                      record: 'baseline',
                      section: 'pages',
                  },
              }
            : {}),
        passes: Object.fromEntries(
            Object.entries(results).map(([name, result]) => [
                name,
                async () => ({ check: () => result }),
            ]),
        ),
    };
}

const finding = (rule: string) => ({ message: 'm', path: 'a.md', rule });

const HELD = '{\n    "other": { "x/y": 1 },\n    "pages": { "links/dead": 4 }\n}\n';

describe('recordHeld', () => {
    test('writes the section from what every held pass finds, and leaves the others', async () => {
        // Given - two held passes, three findings between them, and an older section
        const root = projectHolding(HELD);
        const said = printed();

        // When - the debt is recorded
        const status = await recordHeld(
            [root],
            checkerOf({
                links: { findings: [finding('links/dead'), finding('links/dead')] },
                words: { findings: [finding('words/long')] },
            }),
        );

        // Then - the section states the three, and the other section still stands
        expect({
            sections: JSON.parse(sectionsOf(root)) as unknown,
            said: said(),
            status,
        }).toStrictEqual({
            said: '.studio/baseline.json › pages written: 3 finding(s) across 2 rule(s)\n',
            sections: { other: { 'x/y': 1 }, pages: { 'links/dead': 2, 'words/long': 1 } },
            status: 0,
        });
    });

    test('leaves the section as it was when a pass could not judge, and says why', async () => {
        // Given - a pass that fails before it reads anything
        const root = projectHolding(HELD);
        const said = printed();

        // When - the debt is recorded
        const status = await recordHeld(
            [root],
            checkerOf({ links: { failed: true, lines: ['the tool is absent', 'install it'] } }),
        );

        // Then - the file keeps its bytes
        expect([status, said(), sectionsOf(root)]).toStrictEqual([
            1,
            'the tool is absent\ninstall it\n',
            HELD,
        ]);
    });

    test('fails without a word when a pass that could not judge gives no reason', async () => {
        // Given - a pass that only says it failed
        const root = projectHolding(HELD);
        const said = printed();

        // When - the debt is recorded
        const status = await recordHeld([root], checkerOf({ links: { failed: true } }));

        // Then - nothing is invented for it
        expect([status, said(), sectionsOf(root)]).toStrictEqual([1, '', HELD]);
    });

    test('writes nothing for a section no pass holds', async () => {
        // Given - a held section with an empty list of passes
        const root = projectHolding(HELD);
        const said = printed();

        // When - the debt is recorded
        const status = await recordHeld([root], checkerOf({}));

        // Then - the file keeps its bytes
        expect([status, said(), sectionsOf(root)]).toStrictEqual([0, '', HELD]);
    });

    test('has nothing to record for a checker that holds no section', async () => {
        // Given - a checker whose passes are all judged at zero
        const said = printed();

        // Then - it records nothing
        expect([await recordHeld(['.'], checkerOf({ links: {} }, false)), said()]).toStrictEqual([
            0,
            '',
        ]);
    });
});
