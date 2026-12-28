import { strictEqual } from 'node:assert';
import {
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';

import { gitRun } from '../../../../../lint/kit/project/git.js';
import { parsedObject } from '../../../../../lint/kit/project/json.js';
import { VERDICT_FILE } from '../gate-verdict.js';
import { PROVEN_FOLDER } from '../proven.js';
import type { Host } from '../proven.js';

export const HOST: Host = {
    arch: 'arm64',
    environment: {},
    node: 'v24.0.0',
    platform: 'darwin',
    toolchain: '11.0.0 build-a',
};

export function folder(): string {
    const made = realpathSync(mkdtempSync(`${tmpdir()}/proven-`));
    onTestFinished(() => {
        rmSync(made, { force: true, recursive: true });
    });

    return made;
}

export function repository(): string {
    const root = folder();
    strictEqual(gitRun(root, ['init', '--quiet']).status, 0);
    writeFileSync(join(root, '.gitignore'), 'node_modules/\n.artifacts/\n');
    writeFileSync(join(root, 'package-lock.json'), '{"lockfileVersion":3}\n');
    writeFileSync(join(root, 'index.ts'), 'export const a = 1;\n');
    mkdirSync(join(root, 'node_modules'));
    writeFileSync(join(root, 'node_modules/.package-lock.json'), '{}\n');
    strictEqual(gitRun(root, ['add', '.']).status, 0);

    return root;
}

type Stage = { ran: number; run: () => Promise<number> };

export function stage(statuses: readonly number[] = [], effect: () => void = () => {}): Stage {
    const made: Stage = {
        ran: 0,
        run: async () => {
            effect();
            const status = statuses[made.ran] ?? 0;
            made.ran += 1;

            return await Promise.resolve(status);
        },
    };

    return made;
}

export const DAMAGED_PROOFS = [
    null,
    { at: 'yesterday' },
    { at: 1 },
    { where: false },
    { inputs: {} },
    { verdict: null },
    { verdict: { mutation: null, command: 'check', status: 1, passes: [] } },
    { verdict: { mutation: null, command: 'mutation', status: 0, passes: [] } },
    { verdict: { mutation: null, command: 'check', status: 0 } },
    { stage: 'test' },
    { key: 'other' },
    {
        verdict: {
            mutation: null,
            command: 'check',
            status: 0,
            passes: [{ status: 1, seconds: 1, label: 'type', firstError: null }],
        },
    },
    { verdict: { mutation: null, command: 'check', status: 0, passes: [null] } },
];

export const FAILED_CHECK = {
    command: 'check',
    status: 1,
    passes: [{ label: 'TypeScript Check', status: 1 }],
};

export function singleProof(root: string) {
    const directory = join(root, PROVEN_FOLDER);
    const files = readdirSync(directory);
    strictEqual(files.length, 1);
    const file = join(directory, String(files[0]));
    return { file, saved: parsedObject(readFileSync(file, 'utf8')) };
}

export function gateStage(root: string, statuses: readonly number[] = []): Stage {
    return stage(statuses, () => {
        mkdirSync(join(root, '.artifacts/gate'), { recursive: true });
        writeFileSync(
            join(root, VERDICT_FILE),
            '{"command":"check","mutation":null,"passes":[{"label":"Config (one file)","status":0,"firstError":null,"seconds":0}],"status":0}\n',
        );
    });
}
