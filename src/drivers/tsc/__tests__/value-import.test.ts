import { describe, expect, test } from 'vitest';

import { importsDefault } from '../value-import.js';

describe('value-import', () => {
    test('matches only an eager default import from the requested module', () => {
        // Given - the same name as a default, a type, a named binding and a side effect
        const direct = "import lib from 'example';";
        const candidates = [
            direct,
            "import type lib from 'example';",
            "import { lib } from 'example';",
            "import 'example';",
            "import lib from 'other';",
            'import lib from example;',
            'export const example = true;',
            null,
        ];

        // Then - only the default imports the value that the application reads
        expect(
            candidates.filter((text) => importsDefault('app.ts', text, 'example')),
        ).toStrictEqual([direct]);
    });
});
