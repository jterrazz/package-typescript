import { specification } from '@jterrazz/test';
import { resolve } from 'node:path';
import { afterAll } from 'vitest';

// invariant: probe the preset with the editor tool installed by the packed product.
const CONSUMER = resolve(import.meta.dirname, '__setup__/packed/consumer.ts');

export const { cli, cleanup } = await specification.cli(`node ${CONSUMER} oxfmt`);

afterAll(cleanup);
