import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, onTestFinished, test } from 'vitest';

import { knipSettingsOf } from '../../../../drivers/knip/settings.js';
import { withLoadedPackages } from '../loaded-packages.js';

const both = { config: '5', yaml: '2' };
const runtime = "import configuration from 'config';";

function app(
    manifest: Readonly<Record<string, unknown>>,
    name = 'config/default.yml',
    source = runtime,
    file = 'src/main.ts',
): string {
    const root = mkdtempSync(join(tmpdir(), 'loader-'));
    onTestFinished(() => {
        rmSync(root, { force: true, recursive: true });
    });
    writeFileSync(join(root, 'package.json'), JSON.stringify(manifest));
    mkdirSync(join(root, dirname(name)), { recursive: true });
    writeFileSync(join(root, name), 'enabled: true\n');
    mkdirSync(join(root, dirname(file)), { recursive: true });
    writeFileSync(join(root, file), source);

    return root;
}

function loadsYaml(unit: string): boolean {
    const settings = withLoadedPackages(knipSettingsOf({}), {
        presets: [],
        workspaceRoot: false,
        unit,
    });

    return settings.ignoreDependencies.includes('yaml');
}

describe('loaded-packages', () => {
    test('only production declarations for both modules can load the parser', () => {
        // Given - the pair, either half and the pair installed only for development
        const units = [
            app({ dependencies: both }),
            app({ dependencies: { yaml: '2' } }),
            app({ dependencies: { config: '5' } }),
            app({ devDependencies: both }),
        ];

        // Then - only the first application carries the loader and its parser
        expect(units.map(loadsYaml)).toStrictEqual([true, false, false, false]);
    });

    test('only a YAML default is read through the YAML parser', () => {
        // Given - both spellings and files the loader would not parse as YAML defaults
        const names = [
            'config/default.yml',
            'config/default.yaml',
            'config/default.json',
            'default.yml',
        ];
        const units = names.map((name) => app({ dependencies: both }, name));

        // Then - neither JSON nor a file outside the configuration folder counts
        expect(units.map(loadsYaml)).toStrictEqual([true, true, false, false]);
    });

    test('the application must import the config value', () => {
        // Given - a value import alongside comments, binary content and unrelated syntax
        const sources = [
            runtime,
            `// ${runtime}`,
            `\0${runtime}`,
            "import 'config';",
            "const name = 'config';",
            'import settings from config;',
            "import type Config from 'config';",
            "import { type Config } from 'config';",
            "import settings from 'other-config';",
            "import settings from 'other';",
        ];
        // When - each example is the only module in the application
        const matched = sources.filter((source) =>
            loadsYaml(app({ dependencies: both }, 'config/default.yml', source)),
        );

        // Then - only a runtime default import of config proves the load
        expect(matched).toStrictEqual([runtime]);
    });

    test('loading config only in a test or a document cannot justify the application parser', () => {
        // Given - the same import in production, proofs, tooling, a fixture, a note and a declaration
        const files = [
            'src/compose.ts',
            'src/values.spec.tsv.ts',
            'src/__tests__/cli.ts',
            'scripts/install.ts',
            'src/__fixtures__/main.ts',
            'src/how.md',
            'src/types.d.ts',
            'src/nested.test.ts',
            'src/app.spec.ts',
            'src/file.test-d.ts',
        ];
        // When - the same import moves between those files
        const matched = files.filter((file) =>
            loadsYaml(app({ dependencies: both }, 'config/default.yml', runtime, file)),
        );

        // Then - a format such as .tsv inside a module name does not make it a spec
        expect(matched).toStrictEqual(['src/compose.ts', 'src/values.spec.tsv.ts']);
    });

    test('a missing manifest gives no evidence that a package loads a parser', () => {
        // Given - code and a configuration file outside any package
        const unit = app({ dependencies: both });
        rmSync(join(unit, 'package.json'));

        // Then - those files alone cannot account for yaml
        expect(loadsYaml(unit)).toBe(false);
    });

    test('only the package that reads YAML accounts for the parser', () => {
        // Given - a loader at the workspace root, in a member and in a JSON-only application
        const manifest = { dependencies: both, devDependencies: { first: '1', second: '1' } };
        const unit = app(manifest);
        const json = app(manifest, 'config/default.json');
        const settings = knipSettingsOf({});
        const presets = [
            {
                loadedPackages: (path: string) => (path === unit ? ['first'] : ['second']),
                package: 'tool',
            },
            { package: 'other' },
        ];

        // When - each unit declares its dynamically loaded packages
        const root = withLoadedPackages(settings, { presets, workspaceRoot: true, unit });
        const member = withLoadedPackages(settings, { presets, workspaceRoot: false, unit });
        const other = withLoadedPackages(settings, { presets, workspaceRoot: false, unit: json });

        // Then - no load is inherited from the root, and the parser is local to the YAML member
        expect([root, member, other]).toStrictEqual([
            { entry: [], ignore: [], ignoreBinaries: [], ignoreDependencies: [] },
            { entry: [], ignore: [], ignoreBinaries: [], ignoreDependencies: ['first', 'yaml'] },
            { entry: [], ignore: [], ignoreBinaries: [], ignoreDependencies: ['second'] },
        ]);
    });

    test('only an Astro project that runs its own checker loads the checker package', () => {
        // Given - the pair, a missing runner and a missing checker
        const pair = app({ devDependencies: { astro: '6', '@astrojs/check': '1' } });
        const checker = app({ devDependencies: { '@astrojs/check': '1' } });
        const runner = app({ dependencies: { astro: '6' } });
        const projects = [
            { platform: 'astro', unit: pair },
            { platform: 'node', unit: pair },
            { platform: 'astro', unit: checker },
            { platform: 'astro', unit: runner },
        ] as const;

        // When - each project names its platform
        const loads = projects.map(
            (project) =>
                withLoadedPackages(knipSettingsOf({}), {
                    ...project,
                    presets: [],
                    workspaceRoot: false,
                }).ignoreDependencies,
        );

        // Then - declaring the tool alone gives no credit
        expect(loads).toStrictEqual([['@astrojs/check'], [], [], []]);
    });

    test('the Studio mobile runner selects the installed XCUITest driver through Appium', () => {
        // Given - an iOS project, a different Appium client and two incomplete installations
        const driver = 'appium-xcuitest-driver';
        const pair = app({ devDependencies: { appium: '3', [driver]: '13' } });
        const client = app({ devDependencies: { appium: '3' } });
        const plugin = app({ devDependencies: { [driver]: '13' } });
        const mobile = { loadedPackages: () => ['appium'], package: '@jterrazz/test' };
        const browsers = { loadedPackages: () => ['playwright'], package: '@jterrazz/test' };
        const unrelated = { ...mobile, package: 'other-client' };
        const projects = [
            { presets: [mobile], unit: pair },
            { presets: [unrelated, browsers], unit: pair },
            { presets: [browsers], unit: pair },
            { presets: [mobile], unit: client },
            { presets: [mobile], unit: plugin },
        ];

        // When - the presets announce the clients they actually use
        const loads = projects.map(
            (project) =>
                withLoadedPackages(knipSettingsOf({}), { ...project, workspaceRoot: false })
                    .ignoreDependencies,
        );

        // Then - only the first client accounts for the driver, and no undeclared peer is hidden
        expect(loads).toStrictEqual([['appium', driver], ['appium'], [], ['appium'], []]);
    });

    test('a loader appends to the declared settings without overwriting them', () => {
        // Given - a package with its own entries and a preset mentioning a package twice
        const unit = app({ dependencies: both, devDependencies: { one: '1', two: '1' } });
        const settings = {
            entry: ['entry.ts'],
            ignore: [],
            ignoreBinaries: ['make'],
            ignoreDependencies: ['one'],
        };
        const presets = [
            { loadedPackages: () => ['one', 'two', 'two', 'undeclared'], package: 'tool' },
        ];

        // Then - the package keeps its settings and adds each new load once
        expect(withLoadedPackages(settings, { presets, workspaceRoot: false, unit })).toStrictEqual(
            {
                entry: ['entry.ts'],
                ignore: [],
                ignoreBinaries: ['make'],
                ignoreDependencies: ['one', 'two', 'yaml'],
            },
        );
    });
});
