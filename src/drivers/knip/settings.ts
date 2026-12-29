import { join } from 'node:path';

import { isFileOnDisk } from '../../../lint/kit/project/fs-cache.js';
import { objectOf } from '../../../lint/kit/project/json.js';
import { declaredDependencies } from '../../../lint/kit/project/manifest.js';
import { isExecutable } from '../../../lint/kit/project/package-root.js';

export type KnipSettings = {
    entry: readonly string[];
    ignore: readonly string[];
    ignoreBinaries: readonly string[];
    ignoreDependencies: readonly string[];
};

export type KnipUnit = { entries: readonly string[]; settings: KnipSettings };

/** The root's unit, and each workspace member's by its folder. */
export type KnipProject = KnipUnit & { members: Readonly<Record<string, KnipUnit>> };

export function knipSettingsOf(section: unknown): KnipSettings {
    const written = objectOf(objectOf(section).knip);
    const named = (key: string): string[] => Object.keys(objectOf(written[key]));

    return {
        entry: named('entry'),
        ignore: named('ignore'),
        ignoreBinaries: named('ignoreBinaries'),
        ignoreDependencies: named('ignoreDependencies'),
    };
}

/** Recognise the build commands of this unit and the actual shims its toolchain installed. */
export function withProjectTools(unit: string, settings: KnipSettings): KnipSettings {
    const binaries = new Set(settings.ignoreBinaries);
    if (isFileOnDisk(join(unit, 'go.mod'))) {
        binaries.add('go');
    }
    if (isFileOnDisk(join(unit, 'Makefile'))) {
        binaries.add('make');
    }
    if (declaredDependencies(unit).has('@jterrazz/typescript')) {
        for (const name of ['oxfmt', 'oxlint']) {
            const path = join(unit, 'node_modules/.bin', name);
            if (isFileOnDisk(path) && isExecutable(path)) {
                binaries.add(name);
            }
        }
    }

    return { ...settings, ignoreBinaries: [...binaries] };
}
