import { refusal } from '../../kit/catalogue/lesson.js';
import type { Preset } from '../../kit/project/preset.js';

export function exampleRootsOf(
    units: readonly string[],
    configs: readonly { resolved: { presets: readonly Pick<Preset, 'productExamples'>[] } }[],
): string[] {
    const roots = new Set<string>();
    for (const [index, unit] of units.entries()) {
        for (const preset of configs[index]?.resolved.presets ?? []) {
            const paths = preset.productExamples;
            if (paths === undefined || paths === false) {
                continue;
            }
            for (const path of paths === true ? ['src'] : paths) {
                if (!/^(?:[a-z0-9-]+\/)*src$/u.test(path) || path.split('/').includes('specs')) {
                    throw new Error(
                        refusal({
                            fix: 'set productExamples to true for src or list source roots ending in src outside specs',
                            found: `invalid product example root: ${path}`,
                            read: 'docs/reference/quality-checks.md#the-names-tree-pass',
                            why: 'design examples and shared fixtures belong only in opted-in source trees',
                        }),
                    );
                }
                roots.add(unit + path);
            }
        }
    }
    return [...roots];
}
