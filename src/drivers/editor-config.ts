import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

import { CAPACITY_VARIABLE, capacityNamed } from '../../lint/kit/project/capacity.js';
import { isFileOnDisk } from '../../lint/kit/project/fs-cache.js';

export type ToolConfig = {
    args: string[];
    ignoresOf: string | undefined;
    own: string | undefined;
    path: string;
};

/** An explicit CPU budget caps each editor tool independently. */
export function editorThreads(): string[] {
    const named = capacityNamed(process.env[CAPACITY_VARIABLE]);
    if (named === 'unreadable' || named?.cpus === undefined) {
        return [];
    }

    return [`--threads=${String(Math.min(named.cpus, availableParallelism()))}`];
}

/** The config an editor tool runs with: the project's own, under the first name it keeps, else this package's stand-in, handed by path. */
export function editorConfigOf(names: readonly string[], standIn: string): ToolConfig {
    const own = names.find((name) => isFileOnDisk(name));
    if (own !== undefined) {
        return { args: [], ignoresOf: undefined, own, path: join(process.cwd(), own) };
    }

    return { args: ['-c', standIn], ignoresOf: standIn, own: undefined, path: standIn };
}
