import { specification } from '@jterrazz/test';
import { afterAll } from 'vitest';

const { cleanup, lint } = await specification.lint({
    presets: [],
    settings: { kind: 'library', platform: 'node' },
});

export { lint };

afterAll(cleanup);
