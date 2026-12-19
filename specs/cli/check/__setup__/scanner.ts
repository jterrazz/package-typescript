import { spawnSync } from 'node:child_process';
import { delimiter } from 'node:path';

// outside: which scanner answers depends on the machine's PATH, so the chain names it by handing over a PATH.

export function pathWithoutGitleaks(): string {
    const binary = spawnSync('which', ['gitleaks'], { encoding: 'utf8' }).stdout.trim();
    return (process.env.PATH ?? '')
        .split(delimiter)
        .filter((folder) => binary === '' || !binary.startsWith(`${folder}/`))
        .join(delimiter);
}
