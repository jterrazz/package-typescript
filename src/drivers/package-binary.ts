import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

/** Resolves a binary inside the package that ships it, wherever the install put that package. */
export function packageBinary(name: string, binary: string): string {
    const manifest = createRequire(import.meta.url).resolve(`${name}/package.json`);

    return join(dirname(manifest), 'bin', binary);
}
