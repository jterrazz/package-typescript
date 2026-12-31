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
                        `Expected an example source root ending in src, received ${path}`,
                    );
                }
                roots.add(unit + path);
            }
        }
    }
    return [...roots];
}
