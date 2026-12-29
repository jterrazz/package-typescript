import { existsSync, realpathSync } from 'node:fs';
import type { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

// invariant: a path beside the settings file and a name its own manifest maps are that repository's, never the toolchain's; an address names one place wherever it is asked from.
const isItsOwn = (specifier: string): boolean =>
    specifier.startsWith('.') || specifier.startsWith('#');

// outside: a repository with no `package.json` installs nothing: `npx` lays the presets its settings file imports beside the toolchain it runs, where Node never looks from that file. A project's own install answers for a project, so a dependency it forgot to declare still fails.
export async function loadSettings(
    path: string,
    register: typeof registerHooks | undefined,
    load: () => Promise<unknown>,
): Promise<unknown> {
    const installed = existsSync(join(dirname(path), 'package.json'));
    // outside: Node names a module's importer by its real path.
    const { href } = pathToFileURL(realpathSync(path));
    const hooks = register?.({
        load(url, context, nextLoad) {
            // invariant: settings export an ES module. Give only that file a format when Node has none.
            if (url.split('?')[0] === href) {
                return nextLoad(url, { ...context, format: context.format ?? 'module-typescript' });
            }

            return nextLoad(url, context);
        },
        resolve(specifier, context, nextResolve) {
            try {
                return nextResolve(specifier, context);
            } catch (error) {
                if (installed || isItsOwn(specifier) || context.parentURL?.split('?')[0] !== href) {
                    throw error;
                }
                try {
                    return nextResolve(specifier, { ...context, parentURL: import.meta.url });
                } catch {
                    throw error;
                }
            }
        },
    });
    try {
        return await load();
    } finally {
        hooks?.deregister();
    }
}
