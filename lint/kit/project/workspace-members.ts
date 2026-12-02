// outside: a member is a directory matching a glob AND holding a package.json, as the package managers rule.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { Dirent } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

import { GO_GROUND_FOLDER, isGroundFolder } from './ground.js';
import { MEMBER_DEPTH, readManifest, workspacePatterns } from './manifest.js';

const SKIPPED = new Set(['dist', 'node_modules']);

const GIT = '.git';

function toPattern(glob: string): RegExp {
    const escaped = glob
        .replaceAll(/[.+^${}()|[\]\\]/gu, String.raw`\$&`)
        .replaceAll('**', ' ')
        .replaceAll('*', '[^/]*')
        .replaceAll(' ', '.*');

    // Stryker disable next-line StringLiteral: every character the pattern holds that the unicode flag reads otherwise is escaped, and a path is ASCII
    return new RegExp(`^${escaped}$`, 'u');
}

// outside: pnpm declares its members in `pnpm-workspace.yaml`, a `packages:` list of globs, and keeps no `workspaces` field in the manifest.
export function pnpmWorkspacePatterns(root: string): string[] {
    let text: string;
    try {
        text = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8');
    } catch {
        return [];
    }
    const lines = text.split('\n');
    const start = lines.findIndex((line) => /^packages:\s*(?:#.*)?$/u.test(line));
    if (start === -1) {
        return [];
    }
    const listed: string[] = [];
    for (const line of lines.slice(start + 1)) {
        // Stryker disable next-line OptionalChaining: a chain whose first link is null stops there, so the second link is never asked
        const item = /^\s+-\s+(?<quote>['"]?)(?<glob>.+?)\k<quote>\s*(?:#.*)?$/u.exec(line)?.groups
            ?.glob;
        if (item !== undefined) {
            listed.push(item);
        } else if (/^\S/u.test(line)) {
            break;
        }
    }

    return listed;
}

function memberGlobs(absolute: string): string[] {
    const manifest = readManifest(absolute);
    const declared = manifest === null ? [] : workspacePatterns(manifest);

    return declared.length > 0 ? declared : pnpmWorkspacePatterns(absolute);
}

/** A monorepo is the repository's shape, never a kind: its package manager's member globs say so, and its root is a container that declares none. */
export const isMonorepoRoot = (root: string): boolean => memberGlobs(resolve(root)).length > 0;

// invariant: empty for a single-package project, which every caller reads as "the root is the unit".
// Stryker disable next-line StringLiteral: resolve reads an empty root as the working folder, as it reads a dot
export function workspaceMembers(root = '.'): string[] {
    const absolute = resolve(root);
    const listed = memberGlobs(absolute);
    // Stryker disable next-line MethodExpression: a negated glob read as a pattern opens on `!`, which no path does, so it matches nothing whether it is dropped or kept
    const included = listed.filter((glob) => !glob.startsWith('!'));
    const patterns = included.map((glob) => toPattern(glob.replace(/\/+$/u, '')));

    // Stryker disable next-line ConditionalExpression,BlockStatement: with no pattern no folder matches, so the walk finds none; the guard only spares reading the tree
    if (patterns.length === 0) {
        return [];
    }

    const members = new Set<string>();

    function walk(dir: string, depth: number): void {
        if (depth > MEMBER_DEPTH) {
            return;
        }

        let entries: Dirent[];
        try {
            entries = readdirSync(dir, { withFileTypes: true });
        } catch {
            return;
        }

        for (const entry of entries) {
            if (
                !entry.isDirectory() ||
                entry.name.startsWith('.') ||
                SKIPPED.has(entry.name) ||
                isGroundFolder(entry.name) ||
                entry.name === GO_GROUND_FOLDER
            ) {
                continue;
            }

            const child = join(dir, entry.name);
            const path = relative(absolute, child).split(sep).join('/');

            if (patterns.some((pattern) => pattern.test(path)) && readManifest(child) !== null) {
                members.add(path);
            }

            walk(child, depth + 1);
        }
    }

    walk(absolute, 0);

    return [...members].toSorted();
}

// invariant: a member's files end where the folder of a member it holds begins, and `members` lists a member before the ones it holds.
export const memberOwning = (members: readonly string[], path: string): string | undefined =>
    members.findLast((member) => path.startsWith(`${member}/`));

/** The members a member's folder holds, each named from that folder. */
export const membersInside = (members: readonly string[], member: string): string[] =>
    members
        .filter((inner) => inner.startsWith(`${member}/`))
        .map((inner) => inner.slice(member.length + 1));

// invariant: a member lists no member of its own, and the ones its folder holds are listed by the workspace it belongs to, the first ancestor whose list names it.
/** The members a unit's folder holds, named from it: a workspace root's own list, and for a member the ones its workspace lists inside it. */
// Stryker disable next-line StringLiteral: resolve reads an empty root as the working folder, as it reads a dot
export function membersHeldBy(root = '.'): string[] {
    const absolute = resolve(root);
    const own = workspaceMembers(absolute);
    if (own.length > 0) {
        return own;
    }
    let ancestor = dirname(absolute);
    // invariant: a repository is where a workspace ends, so the walk up stops at the first folder holding `.git`, and a workspace above it is another project's.
    while (!existsSync(join(absolute, GIT)) && ancestor !== dirname(ancestor)) {
        const members = workspaceMembers(ancestor);
        const unit = relative(ancestor, absolute).split(sep).join('/');
        if (members.includes(unit)) {
            return membersInside(members, unit);
        }
        if (existsSync(join(ancestor, GIT))) {
            break;
        }
        ancestor = dirname(ancestor);
    }

    return [];
}
