import { specification } from '@jterrazz/test';
import { resolve } from 'node:path';
import { afterAll } from 'vitest';

const REPOSITORY = resolve(import.meta.dirname, '../..');

const { cleanup, lint } = await specification.lint({
    checkers: [
        `node ${REPOSITORY}/dist/checker.js names --ls-lint ${REPOSITORY}/node_modules/.bin/ls-lint`,
    ],
});

export { lint };

afterAll(cleanup);
