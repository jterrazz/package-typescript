import { specification } from '@jterrazz/test';
import { resolve } from 'node:path';
import { afterAll } from 'vitest';

import { ONE_FORM } from './__setup__/oxlint-forms.js';

// invariant: probe the preset with the editor tool installed by the packed product.
const CONSUMER = resolve(import.meta.dirname, '__setup__/packed/consumer.ts');

export const { cli, cleanup } = await specification.cli(`node ${CONSUMER} oxlint`, {
    defaults: ONE_FORM,
});

afterAll(cleanup);
