/** The knip config every project is checked against, before what its manifest, build and settings add. */
export const KNIP_PRESET: Readonly<Record<string, unknown>> = {
    // invariant: an export used in its own file is not dead: a test exports what the same file's `afterAll` reads.
    ignoreExportsUsedInFile: true,
    // outside: setting `entry` replaces knip's default, so its two defaults lead; the command adds the build's entries.
    entry: [
        '{index,cli,main}.{js,mjs,cjs,jsx,ts,tsx,mts,cts}!',
        'src/{index,cli,main}.{js,mjs,cjs,jsx,ts,tsx,mts,cts}!',
        'oxlint.config.ts',
        'oxfmt.config.ts',
        'studio.config.ts',
        'vitest.config.ts',
        // invariant: a `*.cli.ts` is a command run by its path, which no import reaches.
        // Stryker disable next-line StringLiteral: the knip pass reads this preset in a command the specs spawn, beyond what a mutant of this module reaches; specs/cli/check/knip-base-config.spec.yaml proves the entry
        '**/*.cli.ts',
        // invariant: a `*.render.tsx` is a jest-expo test, which jest collects by its name and no import reaches.
        // Stryker disable next-line StringLiteral: the knip pass reads this preset in a command the specs spawn, beyond what a mutant of this module reaches; specs/cli/check/knip-base-config.spec.yaml proves the entry
        '**/*.render.tsx',
    ],
};
