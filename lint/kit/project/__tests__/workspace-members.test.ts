import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, onTestFinished, test } from 'vitest';

import { MEMBER_DEPTH } from '../manifest.js';
import {
    isMonorepoRoot,
    memberOwning,
    membersHeldBy,
    membersInside,
    pnpmWorkspacePatterns,
    workspaceMembers,
} from '../workspace-members.js';

function tree(files: Readonly<Record<string, string>>): string {
    const root = mkdtempSync(join(tmpdir(), 'workspace-members-'));
    onTestFinished(() => {
        rmSync(root, { force: true, recursive: true });
    });
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), text);
    }

    return root;
}

const nested = (depth: number): string =>
    `${Array.from({ length: depth }, (_, index) => `d${String(index)}`).join('/')}/package.json`;

const PACKAGE = '{ "name": "member", "private": true }\n';

const workspaces = (...globs: string[]): string =>
    `${JSON.stringify({ name: 'root', private: true, workspaces: globs })}\n`;

describe('workspaceMembers', () => {
    test.each([
        ['a list of unquoted globs', 'packages:\n  - apps/*\n  - libs/*\n', ['apps/*', 'libs/*']],
        [
            'single quotes and double quotes',
            'packages:\n  - \'apps/*\'\n  - "libs/*"\n',
            ['apps/*', 'libs/*'],
        ],
        [
            'a comment on the key and on an item',
            'packages: # members\n  - apps/* # the apps\n',
            ['apps/*'],
        ],
        [
            'a long comment on the key, and a key with trailing blanks',
            'packages:   # all of them, listed below\n  - apps/*\n',
            ['apps/*'],
        ],
        [
            'several spaces after the dash and a tab indent',
            'packages:\n  -   apps/*\n\t- libs/*\n',
            ['apps/*', 'libs/*'],
        ],
        [
            'a negation, kept as written',
            'packages:\n  - apps/*\n  - "!apps/old"\n',
            ['apps/*', '!apps/old'],
        ],
        [
            'a line of another shape in the list, skipped',
            'packages:\n  - apps/*\n  # a note\n\n  - libs/*\n',
            ['apps/*', 'libs/*'],
        ],
        [
            'the next key, which ends the list',
            'packages:\n  - apps/*\ncatalog:\n  - not/a/member\n',
            ['apps/*'],
        ],
        [
            'an indented packages key, which is no member list',
            'catalog:\n  packages:\n    - nope/*\n',
            [],
        ],
        ['a packages key with a value on its line', 'packages: apps/*\n  - libs/*\n', []],
        ['a file with no packages key', 'onlyBuiltDependencies:\n  - esbuild\n', []],
        ['an indented list before any key', '  - esbuild\n  - sharp\n', []],
        [
            'a comment line holding a dash, in the list',
            'packages:\n  - apps/*\n  # a - b\n  - libs/*\n',
            ['apps/*', 'libs/*'],
        ],
        ['an item that is a key', 'packages:\n  - apps/*\n  name: value\n', ['apps/*']],
    ])('reads the packages of a pnpm file: %s', (_case, yaml, expected) => {
        // Given - a root holding that pnpm-workspace.yaml
        const root = tree({ 'pnpm-workspace.yaml': yaml });

        // Then - the globs it lists, in order
        expect(pnpmWorkspacePatterns(root)).toStrictEqual(expected);
    });

    test('reads no package from a root with no pnpm file', () => {
        // Given - a root holding no pnpm-workspace.yaml
        const root = tree({ 'package.json': PACKAGE });

        // Then - nothing listed
        expect(pnpmWorkspacePatterns(root)).toStrictEqual([]);
    });

    test('reads the members of a pnpm workspace from pnpm-workspace.yaml when the manifest declares none', () => {
        // Given - a root with no `workspaces`, a pnpm file with two globs, and members under them
        const root = tree({
            'apps/api/package.json': PACKAGE,
            'apps/web/package.json': PACKAGE,
            'libs/kit/package.json': PACKAGE,
            'libs/notes/readme.md': '# no manifest\n',
            'package.json': '{ "name": "root", "private": true }\n',
            'pnpm-workspace.yaml':
                'packages:\n  - \'apps/*\'\n  - "libs/*"\ncatalog:\n  - nothing/*\n',
            'scratch/other/package.json': PACKAGE,
        });

        // Then - the members the globs reach that hold a manifest
        expect(workspaceMembers(root)).toStrictEqual(['apps/api', 'apps/web', 'libs/kit']);
    });

    test('prefers the manifest’s workspaces to a pnpm file, and has no member where neither declares one', () => {
        // Given - a manifest naming one glob beside a pnpm file naming another, a root whose pnpm file lists no packages, and a folder with neither
        const named = tree({
            'apps/api/package.json': PACKAGE,
            'libs/kit/package.json': PACKAGE,
            'package.json': workspaces('libs/*'),
            'pnpm-workspace.yaml': 'packages:\n  - apps/*\n',
        });
        const silent = tree({
            'apps/api/package.json': PACKAGE,
            'package.json': '{ "name": "root" }\n',
            'pnpm-workspace.yaml': 'onlyBuiltDependencies:\n  - esbuild\n',
        });

        // Then - the manifest decides in the first; the others have no member
        expect([
            workspaceMembers(named),
            workspaceMembers(silent),
            workspaceMembers(tmpdir()),
        ]).toStrictEqual([['libs/kit'], [], []]);
    });

    test('matches a glob as the package managers do: a star stays in its folder, a double star crosses, a dot and a plus are themselves, a trailing slash is dropped, a negation is ignored', () => {
        // Given - members under a star, a double star, a literal with regex characters, and look-alikes of each
        const root = tree({
            'a/b/package.json': PACKAGE,
            'apps/deep/er/package.json': PACKAGE,
            'apps/one/package.json': PACKAGE,
            'libs/v1.0/package.json': PACKAGE,
            'libs/v100/package.json': PACKAGE,
            'tools/c++/package.json': PACKAGE,
            'tools/cxx/package.json': PACKAGE,
            'package.json': workspaces('apps/*', 'a/**/', 'libs/v1.0', 'tools/c++', '!apps/one'),
        });

        // Then - apps/one by the star (the negation excludes nothing), a/b by the double star, libs/v1.0 and tools/c++ as themselves; nothing deeper under a star, nothing by a dot or a plus read as a pattern
        expect(workspaceMembers(root)).toStrictEqual(['a/b', 'apps/one', 'libs/v1.0', 'tools/c++']);
    });

    test('walks past a folder with no manifest to the members beneath it, and into a member to the members it holds', () => {
        // Given - a double-star glob, a plain folder holding a member, and a member holding a member
        const root = tree({
            'group/inner/package.json': PACKAGE,
            'group/inner/nested/package.json': PACKAGE,
            'package.json': workspaces('**'),
        });

        // Then - the inner member is found by walking past `group/`, and the member its folder holds is a member of the workspace too, listed after it
        expect(workspaceMembers(root)).toStrictEqual(['group/inner', 'group/inner/nested']);
    });

    test('under a double star, the ground folders of a member are no member: a manifest in `__fixtures__/` or `testdata/` is a fixture', () => {
        // Given - a member holding a fixture manifest in each ground folder, beside a member inside it
        const root = tree({
            'core/__fixtures__/sample/package.json': PACKAGE,
            'core/inner/package.json': PACKAGE,
            'core/package.json': PACKAGE,
            'core/testdata/sample/package.json': PACKAGE,
            'package.json': workspaces('**'),
        });

        // Then - the member and the one it holds, and no fixture
        expect(workspaceMembers(root)).toStrictEqual(['core', 'core/inner']);
    });

    test('lists a member a glob names inside another member, and no folder of a member that no glob names', () => {
        // Given - two members named one by one, the second inside the first, and a manifest of a fixture beside it that no glob names
        const root = tree({
            'core/extension/package/package.json': PACKAGE,
            'core/fixtures/sample/package.json': PACKAGE,
            'core/package.json': PACKAGE,
            'package.json': workspaces('core', 'core/extension/package'),
        });

        // Then - both members, and the fixture is no member
        expect(workspaceMembers(root)).toStrictEqual(['core', 'core/extension/package']);
    });

    test('memberOwning — a path belongs to the deepest member holding it, a member’s files ending where a member it holds begins', () => {
        // Given - a member, a member inside it, and a sibling whose name opens like the first
        const members = ['core', 'core/extension/package', 'core-kit'];

        // Then - the inner member owns what its folder holds, the outer one the rest of its folder, the sibling its own, and the root what no member holds
        expect(memberOwning(members, 'core/extension/package/src/index.ts')).toBe(
            'core/extension/package',
        );
        expect(memberOwning(members, 'core/extension/page.ts')).toBe('core');
        expect(memberOwning(members, 'core-kit/src/index.ts')).toBe('core-kit');
        expect(memberOwning(members, 'core.ts')).toBeUndefined();
    });

    test('membersInside — the members a member’s folder holds, named from it, and none of a sibling whose name opens like it', () => {
        // Given - a member holding two members at two depths, and a sibling whose name opens like it
        const members = ['core', 'core-kit', 'core/extension/package', 'core/spec'];

        // Then - the two it holds, named from its folder; a member holds neither itself nor a sibling
        expect(membersInside(members, 'core')).toStrictEqual(['extension/package', 'spec']);
        expect(membersInside(members, 'core-kit')).toStrictEqual([]);
    });

    test('membersHeldBy — a workspace root holds its members, a member the ones its workspace lists inside it, and a folder of no workspace none', () => {
        // Given - a workspace with a member inside a member and a member holding none, and a folder that is in no workspace
        const root = tree({
            'apps/web/kit/package.json': PACKAGE,
            'apps/web/package.json': PACKAGE,
            'core/extension/package/package.json': PACKAGE,
            'core/package.json': PACKAGE,
            'core/src/kernel/name.ts': '',
            'package.json': workspaces('core', 'core/extension/package', 'apps/*', 'apps/web/kit'),
        });
        const alone = tree({ 'package.json': PACKAGE });

        // Then - the root's whole list; for a member what sits inside it, named from it, whether its folder is one level under the root or two; nothing for a member holding none, for a folder of a member that is no member, or outside a workspace
        expect(membersHeldBy(root)).toStrictEqual([
            'apps/web',
            'apps/web/kit',
            'core',
            'core/extension/package',
        ]);
        expect([
            membersHeldBy(join(root, 'core')),
            membersHeldBy(join(root, 'apps/web')),
            membersHeldBy(join(root, 'core/extension/package')),
        ]).toStrictEqual([['extension/package'], ['kit'], []]);
        expect(membersHeldBy(join(root, 'core/src'))).toStrictEqual([]);
        expect(membersHeldBy(alone)).toStrictEqual([]);
    });

    test('membersHeldBy — the walk up ends at the repository, so a workspace above it never holds a unit of it', () => {
        // Given - an outer workspace listing every folder, and a repository inside it holding a package and the one inside that
        const outer = tree({
            'package.json': workspaces('**'),
            'repo/.git/HEAD': 'ref: refs/heads/main\n',
            'repo/package.json': PACKAGE,
            'repo/pkg/inner/package.json': PACKAGE,
            'repo/pkg/package.json': PACKAGE,
        });

        // Then - the outer workspace holds nothing of the repository, for its root or for a package of it
        expect(membersHeldBy(join(outer, 'repo/pkg'))).toStrictEqual([]);
        expect(membersHeldBy(join(outer, 'repo'))).toStrictEqual([]);
    });

    test('leaves out dot folders, dist, node_modules and files, and reads down to MEMBER_DEPTH folders and no further', () => {
        // Given - members in a dot folder, in dist, in node_modules, a file named like a member, and members at the last depth read and one past it
        const root = tree({
            '.hidden/member/package.json': PACKAGE,
            [nested(MEMBER_DEPTH + 1)]: PACKAGE,
            [nested(MEMBER_DEPTH + 2)]: PACKAGE,
            'dist/member/package.json': PACKAGE,
            'file-member': 'a file, no folder\n',
            'node_modules/member/package.json': PACKAGE,
            'package.json': workspaces('**'),
        });
        const deepest = nested(MEMBER_DEPTH + 1).replace('/package.json', '');

        // Then - only the member at the depth the walk reaches
        expect(workspaceMembers(root)).toStrictEqual([deepest]);
    });

    test('reads the members of a pnpm workspace whose root holds no manifest, and a glob closed by several slashes', () => {
        // Given - a root with a pnpm file and no package.json, and a manifest whose glob ends in two slashes
        const bare = tree({
            'apps/api/package.json': PACKAGE,
            'pnpm-workspace.yaml': 'packages:\n  - apps/*\n',
        });
        const slashed = tree({
            'apps/api/package.json': PACKAGE,
            'package.json': workspaces('apps/*//'),
        });

        // Then - both find the member
        expect([workspaceMembers(bare), workspaceMembers(slashed)]).toStrictEqual([
            ['apps/api'],
            ['apps/api'],
        ]);
    });

    test('reads no member past MEMBER_DEPTH folders, whichever folder the walk goes through', () => {
        // Given - a member eight folders down, beside a member seven down in another branch
        const deep = Array.from({ length: MEMBER_DEPTH + 2 }, (_, index) => `e${String(index)}`);
        const reachable = Array.from(
            { length: MEMBER_DEPTH + 1 },
            (_, index) => `f${String(index)}`,
        );
        const root = tree({
            [`${deep.join('/')}/package.json`]: PACKAGE,
            [`${reachable.join('/')}/package.json`]: PACKAGE,
            'package.json': workspaces('**'),
        });

        // Then - only the one the walk reaches
        expect(workspaceMembers(root)).toStrictEqual([reachable.join('/')]);
    });

    test('walks past a folder it cannot read', () => {
        // Given - a workspace of every folder, one of them closed to its reader, beside a member
        const root = tree({
            'closed/.keep': '',
            'member/package.json': PACKAGE,
            'package.json': workspaces('*'),
        });
        chmodSync(join(root, 'closed'), 0o000);
        onTestFinished(() => {
            chmodSync(join(root, 'closed'), 0o755);
        });

        // Then - the member, and no throw
        expect(workspaceMembers(root)).toStrictEqual(['member']);
    });

    test('isMonorepoRoot — a root whose manifest or pnpm file lists member globs is a monorepo, before any member exists; one that lists none, or holds no manifest, is not', () => {
        // Given - roots listing globs in the manifest, in pnpm's file, an empty list, and none at all
        const roots = [
            tree({ 'package.json': workspaces('apps/*') }),
            tree({ 'pnpm-workspace.yaml': 'packages:\n  - apps/*\n' }),
            tree({ 'package.json': workspaces() }),
            tree({ 'package.json': PACKAGE }),
            tree({}),
        ];

        // Then - only the two that list globs are monorepos
        expect(roots.map((root) => isMonorepoRoot(root))).toStrictEqual([
            true,
            true,
            false,
            false,
            false,
        ]);
    });
});
