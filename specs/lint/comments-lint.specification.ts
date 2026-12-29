import { specification } from '@jterrazz/test';
import { afterAll } from 'vitest';

const { cleanup, lint } = await specification.lint({
    config: {
        categories: { correctness: 'off' },
        rules: {
            'jterrazz-typescript/comment-no-longer-than-its-function': 'error',
            'jterrazz-typescript/comment-states-its-kind': 'error',
        },
    },
    plugins: ['../../dist/plugin.js'],
});

export { lint };

afterAll(cleanup);
