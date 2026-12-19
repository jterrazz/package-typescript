import { packageBinary } from '../package-binary.js';
import { handOver, run } from '../run.js';

export const tscBinary = (): string => packageBinary('tsrs', 'tsrs');

/** Type-checks one unit, the root's tsconfig or a member's, its report written to `log`. */
export async function typeChecked(tsc: string, unit: string, log: string): Promise<number> {
    return await run(tsc, unit === '.' ? ['--noEmit'] : ['--noEmit', '--project', unit], {
        stderr: 'stdout',
        stdout: { path: log },
    });
}

/** Hands the command line to the compiler this package ships, in the project. */
export async function tscHandedOver(args: readonly string[], project: string): Promise<number> {
    return await handOver(tscBinary(), args, project);
}
