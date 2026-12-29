import { join } from 'node:path';

import { isFileOnDisk } from '../../../lint/kit/project/fs-cache.js';
import { objectOf, stringRecordOf } from '../../../lint/kit/project/json.js';
import { declaredDependencies, readManifest } from '../../../lint/kit/project/manifest.js';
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

// outside: Knip applies each binary named at the root to all of its members. An unused shim or a go.mod alone cannot account for another package's command.
/** Recognise tools named in this unit's scripts and supplied by its module or installed shims. */
export function withProjectTools(unit: string, settings: KnipSettings): KnipSettings {
    const binaries = new Set(settings.ignoreBinaries);
    const scripts = Object.values(stringRecordOf(readManifest(unit)?.scripts));
    const words = new Set(scripts.flatMap((script) => script.split(/[\s;&|]/u)));
    if (words.has('go') && isFileOnDisk(join(unit, 'go.mod'))) {
        binaries.add('go');
    }
    if (declaredDependencies(unit).has('@jterrazz/typescript')) {
        for (const name of ['oxfmt', 'oxlint']) {
            const path = join(unit, 'node_modules/.bin', name);
            if (words.has(name) && isFileOnDisk(path) && isExecutable(path)) {
                binaries.add(name);
            }
        }
    }

    return { ...settings, ignoreBinaries: [...binaries] };
}
