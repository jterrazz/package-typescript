import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path, { join, matchesGlob } from 'node:path';
import { describe, expect, onTestFinished, test, vi } from 'vitest';

import { keptByteForByte } from '../../project/byte-for-byte.js';
import { contextOf } from '../checker.js';
import { readCommandLine } from '../command-line.js';
import { filesKeptByteForByte, verbatimGlobsOf } from '../kept-files.js';

function workspace() {
    const root = mkdtempSync(join(tmpdir(), 'kept-files-'));
    onTestFinished(() => {
        rmSync(root, { force: true, recursive: true });
    });
    const workspaces = ['apps/web', 'apps/web/tools', 'apps/[ab]'];
    writeFileSync(join(root, 'package.json'), JSON.stringify({ workspaces }));
    for (const member of workspaces) {
        mkdirSync(join(root, member), { recursive: true });
        writeFileSync(join(root, member, 'package.json'), '{}');
    }

    return contextOf(readCommandLine([root]), () => []);
}

describe('filesKeptByteForByte', () => {
    test('every built-in glob requires one literal, even in a workspace', async () => {
        // Given - the default trees and test data of each member
        const keeps = await filesKeptByteForByte(workspace());

        // Then - every built-in has a single required name and a matching example
        for (const pattern of keptByteForByte({})) {
            expect(pattern).toMatch(/^[*/]*[.a-z_]+[*/]*$/u);
            const example = pattern.replaceAll('**', 'folder').replaceAll('*', 'example');

            expect(keeps(`apps/web/${example}`)).toBe(true);
        }
    });

    test('skips impossible globs and still checks a possible match with Node', async () => {
        // Given - a workspace with no custom ignores
        const keeps = await filesKeptByteForByte(workspace());
        const match = vi.spyOn(path, 'matchesGlob');
        onTestFinished(() => {
            match.mockRestore();
        });

        // Then - a source path needs no native match, while a hidden file still needs a verdict
        expect(keeps('apps/web/src/main.ts')).toBe(false);
        expect(match).not.toHaveBeenCalled();
        expect(keeps('assets/.hidden')).toBe(false);
        expect(match).toHaveBeenCalledWith('assets/.hidden', 'assets/**');
    });

    test('keeps content and test data only where the native glob matches', async () => {
        // Given - nested members, one with a character class in its name
        const keeps = await filesKeptByteForByte(workspace());

        // Then - every candidate still follows the platform rules for case, dot files and separators
        for (const [file, pattern] of [
            ['assets/icon.svg', 'assets/**'],
            ['apps/web/assets/logo.svg', 'apps/web/assets/**'],
            ['apps/web/assets/.secret', 'apps/web/assets/**'],
            ['apps/web/tools/.next/bundle.js', 'apps/web/tools/.next/**'],
            ['apps/a/public/page.html', 'apps/[ab]/public/**'],
            ['apps/web/ASSETS/logo.svg', 'apps/web/assets/**'],
            ['apps//web/public/home.html', 'apps/web/public/**'],
            [String.raw`apps\web\dist\file.js`, 'apps/web/dist/**'],
            ['src/__fixtures__/a.ts', '**/__fixtures__/**'],
            ['src/.hidden/testdata/go', '**/testdata/**'],
            ['src/a_TEST.GO', '**/*_test.go'],
            ['src/a_test.go', '**/*_test.go'],
            ['src/assets/logo.svg', 'assets/**'],
        ] as const) {
            expect(keeps(file)).toBe(matchesGlob(file, pattern));
        }
    });

    test('applies custom globs and verbatim roots across nested members', async () => {
        // Given - two overlapping rules of a parent and one rule of its child
        const context = workspace();
        const { resolved } = await context.config();
        const configured: typeof context = {
            ...context,
            config: async (unit) => {
                const typescript =
                    unit === join(context.root, 'apps/web/')
                        ? {
                              oxfmt: { ignore: { 'tools/{a,b}/*.md': 'quoted' } },
                              roots: { 'tools/a': { verbatim: true } },
                          }
                        : {};

                return { problem: null, resolved: { ...resolved, sections: { typescript } } };
            },
        };
        const keeps = await filesKeptByteForByte(configured);

        // Then - the parent still protects its trees inside the child, and no sibling
        expect(await verbatimGlobsOf(configured)).toStrictEqual(['apps/web/tools/a/**']);
        expect(
            [
                'apps/web/tools/a/index.ts',
                'apps/web/tools/b/article.md',
                'apps/web/tools/b/index.ts',
                'apps/web/tools/public/icon.svg',
                'apps/a/tools/a/index.ts',
            ].filter(keeps),
        ).toStrictEqual([
            'apps/web/tools/a/index.ts',
            'apps/web/tools/b/article.md',
            'apps/web/tools/public/icon.svg',
        ]);
    });
});
