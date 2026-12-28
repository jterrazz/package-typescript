export const CHECK_SCOPE_SEPARATOR = ',';

export const CHECK_PASSES = [
    'config',
    'typescript',
    'oxlint',
    'oxfmt',
    'gitignore',
    'knip',
    'presets',
    'publish',
    'architecture',
    'astro',
    'suppressions',
    'comments',
    'names',
    'secrets',
    'drift',
] as const;

export type CheckPass = (typeof CHECK_PASSES)[number];

export type Selected = (pass: CheckPass) => boolean;

export const EVERY_PASS: Selected = () => true;

/** The passes that mean something where there is no code: the declaration, the artefact folder, the names of the tree, the comments of its scripts, the secrets and the checks of a preset that judges content. */
export const CONTENT_PASSES: ReadonlySet<CheckPass> = new Set([
    'comments',
    'config',
    'gitignore',
    'names',
    'presets',
    'secrets',
]);
