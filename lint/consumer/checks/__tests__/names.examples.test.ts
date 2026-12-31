import { describe, expect, test } from 'vitest';

import { exampleRootsOf } from '../names.examples.js';
import { lsLintConfig, runLsLint } from '../names.ls-lint.js';
import { LS_LINT, treesOf } from './names.ls-lint.fixtures.js';

const roots = (path: string) =>
    exampleRootsOf([''], [{ resolved: { presets: [{ productExamples: [path] }] } }]);

describe('names.examples', () => {
    test('a boolean opens src in its own workspace member', () => {
        // Given - a product that requests the default source root
        const options = { resolved: { presets: [{ productExamples: true }] } };

        // Then - only that member gets the convention
        expect(exampleRootsOf(['apps/web/'], [options])).toStrictEqual(['apps/web/src']);
    });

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
            'packages/a/src/item/__typo__/wrong.ts',
            'src/item/__design__/item.design.tsx',
        ]);
        // Then - the spec tree and sibling still use the closed list
        expect(Object.keys(result.failures).toSorted()).toStrictEqual([
            'packages/a/specs/__design__',
            'packages/a/src/item/__typo__',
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

    test('an omitted set of roots opens no source tree', () => {
        // Given - the naming policy of an ordinary project
        const options = { ignorePatterns: [], trees: treesOf(['']), units: [''] };

        // Then - omission and an explicit empty list produce the same policy
        expect(lsLintConfig(options)).toBe(lsLintConfig({ ...options, exampleRoots: [] }));
    });

    test('a suffix after src gets a reason and a correction', () => {
        // Given - the product misspells its source folder
        const path = 'src-old';

        // Then - the maintainer knows what was refused and what to change
        expect(() => roots(path)).toThrow('invalid product example root: src-old');
        expect(() => roots(path)).toThrow(
            'design examples and shared fixtures belong only in opted-in source trees',
        );
        expect(() => roots(path)).toThrow(
            'set productExamples to true for src or list source roots ending in src outside specs',
        );
    });
});
