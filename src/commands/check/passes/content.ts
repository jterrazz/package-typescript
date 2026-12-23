import { readSettings } from '../../../../lint/index.rules.js';
import type { Preset, Resolved } from '../../../../lint/kit/project/preset.js';

/** Whether the working directory declares itself `content`: a repository with no code, which only the content passes judge. */
// Stryker disable next-line StringLiteral: the root and an empty name resolve to the working directory alike
export async function holdsContentOnly(unit = '.'): Promise<boolean> {
    const { resolved } = await readSettings(unit);

    return resolved.declaration?.kind === 'content';
}

/** The listed presets whose checks judge the unit: every one, or in a repository with no code those that say they judge content. */
export const presetsJudging = ({
    declaration,
    presets,
}: Pick<Resolved, 'declaration' | 'presets'>): Preset[] =>
    presets.filter(
        ({ judgesContent = false }) => declaration?.kind !== 'content' || judgesContent,
    );
