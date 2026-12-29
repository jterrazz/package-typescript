import { join } from 'node:path';

import { ARTIFACTS, DIST } from '../../../lint/kit/project/build-plan.js';
import { SANDBOX_DEPTH } from './beside.js';
import type { Beside } from './beside.js';

// invariant: the sandbox lies four folders below its member (`.artifacts/stryker/tmp/sandbox-*`), so a spec that climbs `levels` folders out of a member lands `levels` folders above the copy; the repository's top-level entries are linked there, for the climbs that land inside `.artifacts/`.
const besideScript = ({ levels, names, root }: Beside): string =>
    `import { existsSync as present, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

const beside = resolve(process.cwd(), ${JSON.stringify('../'.repeat(levels))});
for (const name of ${JSON.stringify(names)}) {
    if (!present(join(beside, name))) {
        symlinkSync(join(${JSON.stringify(root)}, name), join(beside, name));
    }
}
`;

// outside: the checks a test runs read the git tree, and the sandbox lies in the ignored .artifacts/, where git sees none.
// outside: a framework build finds its workspace root under the nearest git repository (Next.js ignores a pnpm-workspace.yaml above it and cannot resolve `next` hoisted there), so the build runs with the sandbox's repository moved beside it, under the real one, as the build in the checkout does.
// outside: Stryker links the install after the build. Astro may already have filled the sandbox's node_modules with caches, so move only those new caches within the sandbox before Stryker makes the link.
// invariant: the build the suite runs against holds the declarations of the project's own build: a mutant changes what the code does, never the types it declares, and a declaration emitted from instrumented code infers wider types than the code states.
export const sandboxScriptSource = (build: boolean, project: string, beside?: Beside): string =>
    `import { execFileSync } from 'node:child_process';
${build ? "import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, renameSync, statSync } from 'node:fs';\n" : ''}
execFileSync('git', ['init', '--quiet']);
execFileSync('git', ['add', '--all']);
${
    build
        ? `const repository = \`\${process.cwd()}.git\`;
const entry = (path) => lstatSync(path, { throwIfNoEntry: false });
const forLink = entry('node_modules') === undefined && entry(${JSON.stringify(join(project, 'node_modules'))})?.isDirectory();
renameSync('.git', repository);
try {
    execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
} finally {
    renameSync(repository, '.git');
}
if (forLink && entry('node_modules')?.isDirectory() &&
    readdirSync('node_modules', { withFileTypes: true }).every((item) =>
        item.isDirectory() && ['.astro', '.vite-temp'].includes(item.name))) {
    const artifacts = ${JSON.stringify(ARTIFACTS)};
    mkdirSync(artifacts, { recursive: true });
    if (entry(artifacts).isDirectory()) {
        const cache = mkdtempSync(artifacts + '/build-cache-');
        renameSync('node_modules', cache + '/node_modules');
    }
}
const declarations = ${JSON.stringify(join(project, DIST))};
if (existsSync(declarations)) {
    cpSync(declarations, ${JSON.stringify(DIST)}, {
        filter: (path) => statSync(path).isDirectory() || /\\.d\\.[cm]?ts(?:\\.map)?$/u.test(path),
        recursive: true,
    });
}
`
        : ''
}${beside !== undefined && beside.levels > 0 && beside.levels < SANDBOX_DEPTH ? `\n${besideScript(beside)}` : ''}`;
