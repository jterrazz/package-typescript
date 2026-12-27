import { basename } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { OXLINT_CONFIG_NAMES } from '../../../lint/kit/project/editor-config-names.js';
import { binaryIn, HOISTED_BESIDE_PACKAGE } from '../../../lint/kit/project/package-root.js';
import { editorConfigOf, editorThreads } from '../editor-config.js';
import type { ToolConfig } from '../editor-config.js';
import { packageBinary } from '../package-binary.js';
import { run } from '../run.js';

export const oxlintBinary = (fallbackBin = HOISTED_BESIDE_PACKAGE): string =>
    binaryIn('oxlint', fallbackBin);

export const oxlintConfig = (): ToolConfig =>
    editorConfigOf(OXLINT_CONFIG_NAMES, fileURLToPath(import.meta.resolve('#oxlint-standin')));

// outside: oxlint names its backend override after the original linter. A strict install can keep tsrs out of the project's PATH.
function lintEnvironment(): NodeJS.ProcessEnv {
    return {
        ...process.env,
        OXLINT_TSGOLINT_PATH: packageBinary('tsrs', 'tsrs-lint'),
        TSRS_FAST: '0',
    };
}

/** Lints with `args`, the config's arguments, the caller's and the targets, its report appended to `log`. */
export async function linted(
    binary: string,
    args: readonly string[],
    log: string,
): Promise<number> {
    return await run(binary, [...editorThreads(), ...args], {
        env: lintEnvironment(),
        stderr: 'stdout',
        stdout: { append: true, path: log },
    });
}

/** Applies the fixes under `wrapper`, the config that turns the unsafe fixers off, which oxlint must not lint itself. */
export async function fixedUnder(
    binary: string,
    wrapper: string,
    args: readonly string[],
    log: string,
): Promise<number> {
    return await linted(
        binary,
        ['--type-aware', '--fix', '-c', wrapper, '--ignore-pattern', basename(wrapper), ...args],
        log,
    );
}

/** Writes oxlint's suppressions file: every report suppressed, then the suppressions no report needs pruned. */
export async function suppressionsRecorded(
    binary: string,
    config: readonly string[],
    targets: readonly string[],
): Promise<void> {
    const args = [...editorThreads(), ...config, '--type-aware'];
    for (const recording of ['--suppress-all', '--prune-suppressions']) {
        await run(binary, [...args, recording, ...targets], {
            env: lintEnvironment(),
            stderr: 'ignore',
            stdout: 'ignore',
        });
    }
}
