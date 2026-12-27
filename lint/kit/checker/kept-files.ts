import path from 'node:path';

import { keptByteForByte, verbatimTreesOf } from '../project/byte-for-byte.js';
import { workspaceMembers } from '../project/workspace-members.js';
import type { Context } from './pass.js';

type Configured = Pick<Context, 'config' | 'root'>;

async function perUnit(
    context: Configured,
    globsOf: (typescript: unknown, unitRoot: string) => string[],
): Promise<{ glob: string; pattern: string; prefix: string }[]> {
    const units = ['', ...workspaceMembers(context.root).map((member) => `${member}/`)];
    const found = await Promise.all(
        units.map(async (prefix) => {
            const unitRoot = path.join(context.root, prefix);
            const { resolved } = await context.config(unitRoot);

            return globsOf(resolved.sections.typescript, unitRoot).map((pattern) => ({
                glob: `${prefix}${pattern}`,
                pattern,
                prefix,
            }));
        }),
    );

    return found.flat();
}

/** The trees `typescript.roots` declares verbatim, in the root and in every workspace member: what no pass reads or rewrites. */
export async function verbatimGlobsOf(context: Configured): Promise<string[]> {
    const patterns = await perUnit(context, verbatimTreesOf);

    return patterns.map(({ glob }) => glob);
}

// invariant: each built-in glob contains one literal surrounded only by stars and slashes. Never infer a literal from a member name or a project's own glob.
const requiredText = new Map(
    keptByteForByte({}).map((pattern) => [
        pattern,
        pattern.replaceAll('*', '').replaceAll('/', '').toUpperCase(),
    ]),
);

/** The files of the tree a pass neither judges nor rewrites: what the formatter keeps byte for byte (a content tree such as assets/, a script's output, a test's ground), in the root and in every workspace member. */
export async function filesKeptByteForByte(context: Context): Promise<(file: string) => boolean> {
    const globs = await perUnit(context, keptByteForByte);
    // hazard: a member name can make Node reject the glob itself, even on an unrelated file.
    const patterns = globs.map(({ glob, pattern, prefix }) => ({
        glob,
        required: /[^\w./-]/u.test(prefix) ? '' : (requiredText.get(pattern) ?? ''),
    }));

    return (file) => {
        const folded = file.toUpperCase();

        return patterns.some(
            ({ glob, required }) => folded.includes(required) && path.matchesGlob(file, glob),
        );
    };
}
