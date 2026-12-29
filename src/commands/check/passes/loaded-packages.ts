import { join } from 'node:path';

import { isFile } from '../../../../lint/kit/project/fs-cache.js';
import { isSpecialFolderName } from '../../../../lint/kit/project/ground.js';
import { declaredDependencies, readManifest } from '../../../../lint/kit/project/manifest.js';
import type { Preset } from '../../../../lint/kit/project/preset.js';
import { projectFiles, readText } from '../../../../lint/kit/project/project-files.js';
import type { Platform } from '../../../../lint/kit/project/project-kind.js';
import type { KnipSettings } from '../../../drivers/knip/settings.js';
import { importsDefault } from '../../../drivers/tsc/value-import.js';

// outside: node-config loads `yaml` by name from the app when it reads a YAML default.
function loadsYaml(unit: string): boolean {
    const declared = readManifest(unit)?.dependencies;
    if (declared?.config === undefined || declared.yaml === undefined) {
        return false;
    }
    if (!['default.yml', 'default.yaml'].some((name) => isFile(join(unit, 'config', name)))) {
        return false;
    }

    return projectFiles(unit).some(
        (file) =>
            file.startsWith('src/') &&
            file.endsWith('.ts') &&
            !/\.(?:d|spec|test|test-d)\.ts$/u.test(file) &&
            !file.split('/').some(isSpecialFolderName) &&
            importsDefault(file, readText(unit, file), 'config'),
    );
}

// outside: the Studio mobile runner selects XCUITest when opening its Appium session.
function loadsDriver(
    source: string,
    loaded: readonly string[],
    declared: ReadonlySet<string>,
): boolean {
    return (
        source === '@jterrazz/test' &&
        loaded.includes('appium') &&
        declared.has('appium') &&
        declared.has('appium-xcuitest-driver')
    );
}

// outside: Knip inherits the root's dependency ignores in every member, even when written under `workspaces["."]`.
/** Packages a loader uses by name count only inside that loader's own package. */
export function withLoadedPackages(
    settings: KnipSettings,
    {
        platform,
        presets,
        workspaceRoot,
        unit,
    }: {
        platform?: Platform | undefined;
        presets: readonly Pick<Preset, 'loadedPackages' | 'package'>[];
        workspaceRoot: boolean;
        unit: string;
    },
): KnipSettings {
    if (workspaceRoot) {
        return settings;
    }
    const declared = declaredDependencies(unit);
    const packages = new Set(settings.ignoreDependencies);
    // outside: the Astro pass runs `astro check`, which imports its own checker by name.
    if (platform === 'astro' && declared.has('astro') && declared.has('@astrojs/check')) {
        packages.add('@astrojs/check');
    }
    for (const preset of presets) {
        if (preset.loadedPackages === undefined) {
            continue;
        }
        const loaded = preset.loadedPackages(unit);
        for (const name of loaded) {
            if (declared.has(name)) {
                packages.add(name);
            }
        }
        if (loadsDriver(preset.package, loaded, declared)) {
            packages.add('appium-xcuitest-driver');
        }
    }
    if (loadsYaml(unit)) {
        packages.add('yaml');
    }

    return { ...settings, ignoreDependencies: [...packages] };
}
