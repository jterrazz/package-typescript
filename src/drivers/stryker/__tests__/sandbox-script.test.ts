import { execFileSync } from 'node:child_process';
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, onTestFinished, test } from 'vitest';

import { sandboxScriptSource } from '../sandbox-script.js';
import { EXACT, laid, WIDE } from './sources.fixtures.js';

const CACHE = 'node_modules/.astro/vite-sync/entry';
const BUILD = `mkdir -p node_modules/.astro/vite-sync node_modules/.vite-temp && printf cache > ${CACHE}`;

function projectBuiltBy(build: string) {
    const project = mkdtempSync(join(tmpdir(), 'mutation project-'));
    onTestFinished(() => {
        rmSync(project, { force: true, recursive: true });
    });
    const sandbox = join(project, '.artifacts/stryker/tmp/sandbox-1');
    laid(sandbox, {
        'package.json': JSON.stringify({ scripts: { build } }),
        'sandbox.mjs': sandboxScriptSource(true, project),
    });
    return { project, sandbox };
}

describe('sandboxScriptSource', () => {
    test('the build leaves room for Stryker to link the installed dependencies after Astro writes its caches', () => {
        // Given - the project has its own dependencies and the sandbox starts without an install
        const { project, sandbox } = projectBuiltBy(BUILD);
        laid(project, { 'node_modules/library/index.js': 'original' });

        // When - Astro builds in the sandbox before Stryker makes the link
        execFileSync(process.execPath, ['sandbox.mjs'], { cwd: sandbox, stdio: 'ignore' });

        // Then - Stryker can link the install, and the sandbox cache has not reached it
        expect(existsSync(join(sandbox, 'node_modules'))).toBe(false);
        symlinkSync(join(project, 'node_modules'), join(sandbox, 'node_modules'), 'dir');
        expect(readFileSync(join(sandbox, 'node_modules/library/index.js'), 'utf8')).toBe(
            'original',
        );
        expect(existsSync(join(project, CACHE))).toBe(false);
        const artifacts = join(sandbox, '.artifacts');
        expect(
            readdirSync(artifacts).map((child) =>
                readFileSync(join(artifacts, child, CACHE), 'utf8'),
            ),
        ).toStrictEqual(['cache']);
    });

    test('a cache is left alone where the project has no install to link', () => {
        // Given - a member whose dependencies are hoisted
        const { sandbox } = projectBuiltBy(BUILD);

        // When - the build creates its own cache
        execFileSync(process.execPath, ['sandbox.mjs'], { cwd: sandbox, stdio: 'ignore' });

        // Then - no project link is expected here
        expect(readFileSync(join(sandbox, CACHE), 'utf8')).toBe('cache');
    });

    test('a dependency installed by the build stays beside the caches', () => {
        // Given - the build writes its own dependency as well as a cache
        const { project, sandbox } = projectBuiltBy(
            `${BUILD} && mkdir -p node_modules/other && printf local > node_modules/other/index.js`,
        );
        laid(project, { 'node_modules/library/index.js': 'original' });

        // When - both are written
        execFileSync(process.execPath, ['sandbox.mjs'], { cwd: sandbox, stdio: 'ignore' });

        // Then - a real installation is kept intact
        expect(readFileSync(join(sandbox, 'node_modules/other/index.js'), 'utf8')).toBe('local');
        expect(readFileSync(join(sandbox, CACHE), 'utf8')).toBe('cache');
    });

    test('a dependency directory present before the build stays in place', () => {
        // Given - a cache from an earlier step
        const { project, sandbox } = projectBuiltBy(BUILD);
        laid(project, { 'node_modules/library/index.js': 'original' });
        laid(sandbox, { 'node_modules/.astro/earlier': 'keep' });

        // When - the build adds a second cache
        execFileSync(process.execPath, ['sandbox.mjs'], { cwd: sandbox, stdio: 'ignore' });

        // Then - the first step still owns the directory
        expect(readFileSync(join(sandbox, 'node_modules/.astro/earlier'), 'utf8')).toBe('keep');
    });

    test('a dependency link made by the build stays in place', () => {
        // Given - the build uses a linked cache
        const { project, sandbox } = projectBuiltBy(
            `mkdir shared && ln -s shared node_modules && ${BUILD}`,
        );
        laid(project, { 'node_modules/library/index.js': 'original' });

        // When - the link is made during the build
        execFileSync(process.execPath, ['sandbox.mjs'], { cwd: sandbox, stdio: 'ignore' });

        // Then - both the link and its target survive
        expect(realpathSync(join(sandbox, 'node_modules'))).toBe(
            realpathSync(join(sandbox, 'shared')),
        );
        expect(readFileSync(join(sandbox, CACHE), 'utf8')).toBe('cache');
    });

    test('the suite runs against the instrumented build carrying the project’s own declarations', () => {
        // Given - a project built from its sources, and a sandbox whose build infers its declarations wider
        const project = mkdtempSync(join(tmpdir(), 'mutation-project-'));
        const sandbox = mkdtempSync(join(tmpdir(), 'mutation-sandbox-'));
        onTestFinished(() => {
            rmSync(project, { force: true, recursive: true });
            rmSync(sandbox, { force: true, recursive: true });
        });
        laid(project, { 'dist/index.d.ts': EXACT, 'dist/index.js': 'original' });
        const build = `mkdir -p dist/nested && printf '${WIDE}' | tee dist/index.d.ts dist/nested/only.d.ts > /dev/null && printf instrumented > dist/index.js`;
        laid(sandbox, { 'package.json': JSON.stringify({ scripts: { build } }) });
        writeFileSync(join(sandbox, 'sandbox.mjs'), sandboxScriptSource(true, project));

        // When - the sandbox script runs
        execFileSync(process.execPath, ['sandbox.mjs'], { cwd: sandbox, stdio: 'ignore' });

        // Then - the project's declaration replaces the instrumented one, the code and a declaration only the sandbox holds stay
        expect(
            ['dist/index.d.ts', 'dist/index.js', 'dist/nested/only.d.ts'].map((path) =>
                readFileSync(join(sandbox, path), 'utf8'),
            ),
        ).toStrictEqual([EXACT, 'instrumented', WIDE]);
    });

    test('a member’s build runs under the real repository, and the sandbox’s git tree lists the copy without what the build wrote', () => {
        // Given - a workspace repository, and the sandbox of a member two folders down whose build records the repository it runs under
        const made = mkdtempSync(join(tmpdir(), 'mutation-workspace-'));
        const repository = realpathSync(made);
        onTestFinished(() => {
            rmSync(repository, { force: true, recursive: true });
        });
        const sandbox = join(repository, 'packages/web/.artifacts/stryker/tmp/sandbox-1');
        laid(repository, {
            '.gitignore': '.artifacts/\n',
            'pnpm-workspace.yaml': "packages:\n    - 'packages/*'\n",
        });
        execFileSync('git', ['init', '--quiet'], { cwd: repository });
        const build = 'mkdir -p dist && git rev-parse --show-toplevel > dist/root';
        laid(sandbox, { 'package.json': JSON.stringify({ scripts: { build } }) });
        writeFileSync(
            join(sandbox, 'sandbox.mjs'),
            sandboxScriptSource(true, join(repository, 'packages/web')),
        );

        // When - the sandbox script runs
        execFileSync(process.execPath, ['sandbox.mjs'], { cwd: sandbox, stdio: 'ignore' });

        // Then - the build found the workspace's repository, and the sandbox's own repository is back, listing the copy alone
        expect({
            built: readFileSync(join(sandbox, 'dist/root'), 'utf8').trim(),
            listed: execFileSync('git', ['ls-files'], { cwd: sandbox, encoding: 'utf8' })
                .split('\n')
                .filter(Boolean),
        }).toStrictEqual({ built: repository, listed: ['package.json', 'sandbox.mjs'] });
    });

    test('a run that builds nothing only lays the git tree', () => {
        // Given - a project whose suite builds nothing
        const script = sandboxScriptSource(false, '/project');

        // Then - no build, no declaration copied
        expect(script).toBe(
            "import { execFileSync } from 'node:child_process';\n\nexecFileSync('git', ['init', '--quiet']);\nexecFileSync('git', ['add', '--all']);\n",
        );
    });

    test('a member’s sandbox holds the repository’s top-level entries where its specs climb to', () => {
        // Given - a repository with a testdata/ folder and a member two folders down, and the sandbox of that member four folders below it
        const repository = mkdtempSync(join(tmpdir(), 'mutation-repository-'));
        onTestFinished(() => {
            rmSync(repository, { force: true, recursive: true });
        });
        const sandbox = join(repository, 'packages/server/.artifacts/stryker/tmp/sandbox-1');
        laid(repository, { 'testdata/golden.json': '{}', 'packages/server/package.json': '{}' });
        mkdirSync(sandbox, { recursive: true });
        writeFileSync(
            join(sandbox, 'sandbox.mjs'),
            sandboxScriptSource(false, join(repository, 'packages/server'), {
                levels: 2,
                names: ['testdata'],
                root: repository,
            }),
        );

        // When - the sandbox script runs
        execFileSync(process.execPath, ['sandbox.mjs'], { cwd: sandbox, stdio: 'ignore' });

        // Then - a spec of the copy that climbs two folders out of it reads the repository's file, at the place the real tree would have it
        expect(readFileSync(join(sandbox, '../../testdata/golden.json'), 'utf8')).toBe('{}');
    });

    test('no entry is laid for a project that is the repository, nor for a climb that leaves the sandbox’s own folders', () => {
        // Given - a root project (no folder to climb), and a member four folders down
        const root = sandboxScriptSource(false, '/project', {
            levels: 0,
            names: ['docs'],
            root: '/r',
        });
        const deep = sandboxScriptSource(false, '/project', {
            levels: 4,
            names: ['docs'],
            root: '/r',
        });

        // Then - the script only lays the git tree in both
        expect([root, deep]).toStrictEqual([
            sandboxScriptSource(false, '/project'),
            sandboxScriptSource(false, '/project'),
        ]);
    });
});
