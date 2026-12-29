import { accessSync, constants, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { objectOf, parsedObject, stringOf } from './json.js';
import { nearestRoot } from './repository-root.js';

export const PACKAGE_ROOT =
    nearestRoot(import.meta.dirname, (directory) => existsSync(join(directory, 'package.json'))) ??
    import.meta.dirname;

export function isExecutable(path: string): boolean {
    try {
        accessSync(path, constants.X_OK);

        return true;
    } catch {
        return false;
    }
}

export function binaryIn(name: string, fallbackBin: string): string {
    return (
        [join(PACKAGE_ROOT, 'node_modules/.bin', name), join(fallbackBin, name)].find((path) =>
            isExecutable(path),
        ) ?? name
    );
}

export const HOISTED_BESIDE_PACKAGE = join(PACKAGE_ROOT, '../../.bin');

/** Prefer the package manager's shim. Without a shim, the installed package names the executable it ships. */
export function installedBinary(name: string, manifest: () => string): string {
    const linked = binaryIn(name, HOISTED_BESIDE_PACKAGE);
    if (linked !== name) {
        return linked;
    }
    try {
        const path = fileURLToPath(manifest());
        const { bin } = parsedObject(readFileSync(path, 'utf8'));
        const target = stringOf(objectOf(bin)[name]);
        if (target === null) {
            return name;
        }
        const executable = resolve(dirname(path), target);

        return isExecutable(executable) ? executable : name;
    } catch {
        return name;
    }
}

/** The project's own binary (the unit's, from the working directory, then the working directory's own), else the one installed beside this package. */
export function projectBinary(name: string, unit = '.'): string {
    const local = [resolve(process.cwd(), unit), process.cwd()]
        .map((dir) => join(dir, 'node_modules/.bin', name))
        .find((path) => isExecutable(path));

    return local ?? binaryIn(name, HOISTED_BESIDE_PACKAGE);
}
