import { describe, expect, test } from 'vitest';

import { exampleRootsOf } from '../names.examples.js';
import { lsLintConfig, runLsLint } from '../names.ls-lint.js';
import { LS_LINT, treesOf } from './names.ls-lint.fixtures.js';

const roots = (path: string) =>
    exampleRootsOf([''], [{ resolved: { presets: [{ productExamples: [path] }] } }]);

describe('names.examples', () => {
    test('product examples open only the two source folders in the opting unit', () => {
        // Given - a product and a sibling with no examples
        const units = ['', 'packages/a/'];
        const config = lsLintConfig({
            ignorePatterns: [],
            trees: treesOf(units),
            units,
            exampleRoots: exampleRootsOf(units, [
                { resolved: { presets: [{}] } },
                { resolved: { presets: [{ productExamples: ['src', 'web/design/src'] }] } },
            ]),
        });
        // When - each claims a design and the product also puts one in specs
        const result = runLsLint(LS_LINT, config, [
            'packages/a/src/item/__design__/item.design.tsx',
            'packages/a/web/design/src/item/__design__/item.design.tsx',
            'packages/a/src/item/__fixtures__/items.ts',
            'packages/a/specs/__design__/wrong.ts',
            'src/item/__design__/item.design.tsx',
        ]);
        // Then - the spec tree and sibling still use the closed list
        expect(Object.keys(result.failures).toSorted()).toStrictEqual([
            'packages/a/specs/__design__',
            'src/item/__design__',
        ]);
    });

    test('a declaration cannot open a specification tree or escape the unit', () => {
        // Given - a product that tries to open a non-source directory in the root unit
        // Then - each refusal names the invalid root
        expect(() => roots('specs/src')).toThrow('invalid product example root: specs/src');
        expect(() => roots('../src')).toThrow('invalid product example root: ../src');
        expect(() => roots('web')).toThrow('invalid product example root: web');
        expect(() => roots('/src')).toThrow('invalid product example root: /src');
    });
});
