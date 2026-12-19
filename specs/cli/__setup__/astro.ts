import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function stubbed(workdir: string, sync: readonly string[], check = 0): void {
    const binaries = join(workdir, 'node_modules/.bin');
    mkdirSync(binaries, { recursive: true });
    writeFileSync(
        join(binaries, 'astro'),
        [
            '#!/bin/sh',
            'if [ "$1" = sync ]; then',
            ...sync,
            'fi',
            'echo "astro-check-ran"',
            `exit ${String(check)}`,
            '',
        ].join('\n'),
    );
    chmodSync(join(binaries, 'astro'), 0o755);
}

export function astroStub(workdir: string): void {
    stubbed(workdir, [
        '    echo "astro-synced"',
        '    mkdir -p .astro',
        `    printf '%s\\n' "declare module 'astro:middleware' { export const sequence: () => unknown; export const enabled: boolean; }" > .astro/types.d.ts`,
        '    exit 0',
    ]);
}

export function astroStubFailingSync(workdir: string): void {
    stubbed(workdir, ['    echo "astro-sync-failed"', '    exit 1']);
}

export function astroStubFailingCheck(workdir: string): void {
    stubbed(workdir, ['    exit 0'], 1);
}
