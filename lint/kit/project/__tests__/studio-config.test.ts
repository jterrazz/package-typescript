import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, onTestFinished, test } from 'vitest';

import type { BasePresets } from '../preset.js';
import { readConfig, readConfigSync, synchronousLoadProblem } from '../studio-config.js';

function unitWith(files: Readonly<Record<string, string>>): string {
    const unit = mkdtempSync(join(tmpdir(), 'studio-config-'));
    onTestFinished(() => {
        rmSync(unit, { force: true, recursive: true });
    });
    for (const [name, text] of Object.entries(files)) {
        writeFileSync(join(unit, name), text);
    }

    return unit;
}

const MANIFEST = JSON.stringify({
    dependencies: { '@prisma/client': '^7.0.0' },
    devDependencies: { vitest: '^5.0.0' },
});

// value: the base names each package the unit's manifest declares, so a reading shows what it was handed.
const BASE: BasePresets = (declaration, dependencies) => [
    {
        name: 'typescript',
        package: '@jterrazz/typescript',
        settings: { kind: declaration?.kind ?? 'none', uses: [...(dependencies ?? [])] },
    },
];

describe('studio-config', () => {
    test('readConfig and readConfigSync — the base presets read the packages the unit’s own manifest declares, with or without a settings file', async () => {
        // Given - a unit with a manifest and no settings file, and one declaring an api
        const bare = unitWith({ 'package.json': MANIFEST });
        const declared = unitWith({
            'studio.config.ts': "export default { kind: 'api', platform: 'node' };\n",
            'package.json': MANIFEST,
        });

        // When - each is read both ways
        const read = await Promise.all([readConfig(bare, BASE), readConfig(declared, BASE)]);
        const readings = [
            read[0].problem,
            read[0].resolved.sections.typescript,
            readConfigSync(bare, BASE).problem,
            readConfigSync(bare, BASE).resolved.sections.typescript,
            read[1].resolved.sections.typescript,
            readConfigSync(declared, BASE).resolved.sections.typescript,
        ];

        // Then - no file is no problem, every reading carries the two declared packages, the declared unit its kind
        expect(readings).toStrictEqual([
            null,
            { kind: 'none', uses: ['@prisma/client', 'vitest'] },
            null,
            { kind: 'none', uses: ['@prisma/client', 'vitest'] },
            { kind: 'api', uses: ['@prisma/client', 'vitest'] },
            { kind: 'api', uses: ['@prisma/client', 'vitest'] },
        ]);
    });

    test('readConfigSync — a settings file is read once per process, and one that fails to load is its problem', () => {
        // Given - a unit whose settings file loads, then changes, and one whose file throws
        const unit = unitWith({
            'studio.config.ts': "export default { kind: 'cli', platform: 'node' };\n",
        });
        const first = readConfigSync(unit, BASE);
        writeFileSync(
            join(unit, 'studio.config.ts'),
            "export default { kind: 'api', platform: 'node' };\n",
        );
        const broken = unitWith({ 'studio.config.ts': "throw new Error('no settings here');\n" });

        // Then - the second reading is the first itself, and the broken file names its error
        expect(readConfigSync(unit, BASE)).toBe(first);
        expect([first.resolved.declaration, readConfigSync(broken, BASE).problem]).toStrictEqual([
            { kind: 'cli', platform: 'node' },
            'does not load: no settings here',
        ]);
    });

    test('readConfig and readConfigSync — a file exporting no settings object, or settings that do not resolve, is its problem', async () => {
        // Given - a settings file whose default export is a number, and one whose presets are no list
        const units = [
            unitWith({ 'studio.config.ts': 'export default 42;\n' }),
            unitWith({ 'studio.config.ts': "export default { presets: 'test' };\n" }),
        ];

        // When - each is read both ways
        const read = await Promise.all(units.map(async (unit) => await readConfig(unit, BASE)));
        const problems = [...read, ...units.map((unit) => readConfigSync(unit, BASE))].map(
            ({ problem }) => problem,
        );

        // Then - each says what the file lacks
        expect(problems).toStrictEqual([
            'exports no settings object as its default: write `export default defineConfig({ ... })`',
            'holds a `presets` that is not a list',
            'exports no settings object as its default: write `export default defineConfig({ ... })`',
            'holds a `presets` that is not a list',
        ]);
    });

    test('readConfig — a warning the settings file raises reaches the process, but Node’s typeless-package one, and the process keeps its own emitter', async () => {
        // Given - a settings file raising a typeless-package warning both ways Node spells it, then others: with a code, with none, with a type, with nothing
        const unit = unitWith({
            'studio.config.ts': [
                "process.emitWarning('typeless', 'MODULE_TYPELESS_PACKAGE_JSON');",
                "process.emitWarning('typeless', { code: 'MODULE_TYPELESS_PACKAGE_JSON' });",
                "process.emitWarning('kept', { code: 'OTHER' });",
                "process.emitWarning('plain');",
                "process.emitWarning('typed', 'DeprecationWarning');",
                "process.emitWarning('nulled', null);",
                "export default { kind: 'cli', platform: 'node' };",
                '',
            ].join('\n'),
        });
        const warned: unknown[] = [];
        const emitter = (warning: unknown): void => {
            warned.push(warning);
        };
        const original: typeof process.emitWarning = Reflect.get(process, 'emitWarning');
        process.emitWarning = emitter;
        onTestFinished(() => {
            process.emitWarning = original;
        });

        // When - it is read
        await readConfig(unit, BASE);

        // Then - only the other warning reached the emitter, which is the process's again
        expect([warned, process.emitWarning === emitter]).toStrictEqual([
            ['kept', 'plain', 'typed', 'nulled'],
            true,
        ]);
    });

    test('synchronousLoadProblem — a repository with no package.json reaches the presets installed beside the toolchain, and a project its own install alone', async () => {
        // Given - the same settings file importing a package the toolchain installs, in a folder that installs nothing and in one with a manifest, and one importing a package nobody installed
        const settings = "import 'publint';\nexport default {};\n";
        const units = [
            unitWith({ 'studio.config.ts': settings }),
            unitWith({ 'package.json': MANIFEST, 'studio.config.ts': settings }),
            unitWith({ 'studio.config.ts': "import '@jterrazz/absent';\n" }),
        ];

        // When - each is loaded
        const problems = await Promise.all(
            units.map(async (unit) => await synchronousLoadProblem(unit)),
        );

        // Then - the first loads, and each other is told of the package its own file asked for
        expect(problems.map((problem) => problem?.split(' imported from ')[0])).toStrictEqual([
            undefined,
            "Cannot find package 'publint'",
            "Cannot find package '@jterrazz/absent'",
        ]);
    });

    test('synchronousLoadProblem — looks beside the toolchain for a package alone, never for a path or a name of the repository', async () => {
        // Given - settings importing a file the toolchain holds beside its own, a name its manifest maps, and a module that imports what the settings may
        const units = [
            unitWith({ 'studio.config.ts': "import './json.ts';\n" }),
            unitWith({ 'studio.config.ts': "import '#checker';\n" }),
            unitWith({
                'other.ts': "import 'publint';\n",
                'studio.config.ts': "import './other.ts';\n",
            }),
        ];

        // When - each is loaded
        const problems = await Promise.all(
            units.map(async (unit) => await synchronousLoadProblem(unit)),
        );

        // Then - none reaches the toolchain's own
        expect(problems.map((problem) => problem?.split(/ ['"]/u)[0])).toStrictEqual([
            'Cannot find module',
            'Package import specifier',
            'Cannot find package',
        ]);
    });

    test('synchronousLoadProblem — stops looking beside the toolchain once the settings are read, even when they do not load', async () => {
        // Given - a repository that installs nothing, its settings asking for a package nobody has
        const unit = unitWith({ 'studio.config.ts': "import '@jterrazz/absent';\n" });
        const first = await synchronousLoadProblem(unit);

        // When - it becomes a project, asking for a package it never declared
        writeFileSync(join(unit, 'package.json'), MANIFEST);
        writeFileSync(join(unit, 'studio.config.ts'), "import 'publint';\n");
        const second = await synchronousLoadProblem(unit);

        // Then - Node alone answers for a project
        expect(
            [first, second].map((problem) => problem?.split(' imported from ')[0]),
        ).toStrictEqual([
            "Cannot find package '@jterrazz/absent'",
            "Cannot find package 'publint'",
        ]);
    });
});
