import type { Instrumenter } from '@stryker-mutator/instrumenter';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { objectOf } from '../../../lint/kit/project/json.js';

type Ignorer = Parameters<Instrumenter['instrument']>[1]['ignorers'][number];

const isIgnorer = (value: unknown): value is Ignorer =>
    typeof objectOf(value).shouldIgnore === 'function';

/** A mutant as made before any run: its place as a report counts it (from 1), the end of the node it mutates, its mutator and its replacement. */
export type Made = {
    column: number;
    endColumn: number;
    endLine: number;
    file: string;
    line: number;
    mutator: string;
    replacement: string;
};

// outside: Stryker's instrumenter counts a mutant's lines and columns from 0, where its report counts both from 1.
const placeOf = (location: unknown): [number, number] => {
    const { column, line } = objectOf(location);

    return [Number(line) + 1, Number(column) + 1];
};

/** A mutant as made before any run, and whether a directive or an ignorer set it aside there. */
export type Instrumented = Made & { ignored: boolean };

/** Every mutant Stryker makes of the files, through the ignorers the run laid, before any run, those a directive or an ignorer sets aside included. */
export async function mutantsInstrumented(
    project: string,
    files: readonly string[],
    ignorersFile: string,
): Promise<Instrumented[]> {
    // outside: Stryker's packages load only where a mutation run needs them, so every other command starts without them.
    const instrumenter = await import('@stryker-mutator/instrumenter');
    const { noopLogger } = await import('@stryker-mutator/util');
    const laid: unknown = await import(pathToFileURL(join(project, ignorersFile)).href);
    const { strykerPlugins } = objectOf(laid);
    const ignorers = [strykerPlugins]
        .flat()
        .map((plugin) => objectOf(plugin).value)
        .filter((value) => isIgnorer(value));
    const { mutants } = await new instrumenter.Instrumenter(noopLogger).instrument(
        files.map((file) => ({
            content: readFileSync(join(project, file), 'utf8'),
            mutate: true,
            name: join(project, file),
        })),
        // invariant: `legacyDecorators` is the default of Stryker's own `mutator.legacyDecorators`, which no run sets, so a file is parsed here as the run parses it.
        // Stryker disable next-line ArrayDeclaration: Stryker excludes a mutator by its name, and the name a mutant puts in this list is no mutator's, so it excludes nothing, as the empty list does
        { excludedMutations: [], ignorers, legacyDecorators: true, plugins: null },
    );

    return mutants.map(({ fileName, location, mutatorName, replacement, status }) => {
        const [line, column] = placeOf(location.start);
        const [endLine, endColumn] = placeOf(location.end);

        return {
            column,
            endColumn,
            endLine,
            file: fileName.slice(project.length + 1),
            ignored: status === 'Ignored',
            line,
            mutator: mutatorName,
            replacement,
        };
    });
}

/** Every mutant Stryker makes of the files, through the ignorers the run laid, before any run: what a directive or an ignorer sets aside is not made. */
export async function mutantsMade(
    project: string,
    files: readonly string[],
    ignorersFile: string,
): Promise<Made[]> {
    const instrumented = await mutantsInstrumented(project, files, ignorersFile);

    return instrumented
        .filter(({ ignored }) => !ignored)
        .map(({ column, endColumn, endLine, file, line, mutator, replacement }) => ({
            column,
            endColumn,
            endLine,
            file,
            line,
            mutator,
            replacement,
        }));
}
