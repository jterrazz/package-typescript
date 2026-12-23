import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, onTestFinished, test } from 'vitest';

import { oxlintConfigAt, PROFILE_CONFIGS } from '../index.rulebook.js';

function workspace(files: Readonly<Record<string, string>>): string {
    const root = mkdtempSync(join(tmpdir(), 'rulebook-workspace-'));
    onTestFinished(() => {
        rmSync(root, { force: true, recursive: true });
    });
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), text);
    }

    return root;
}

type Config = Awaited<ReturnType<typeof oxlintConfigAt>>;

const baseOverrideIn = (config: Config) => (member: string) =>
    (config.overrides ?? []).find(({ files }) => files.length === 1 && files[0] === `${member}/**`);

function membersSeen(config: Config) {
    const base = baseOverrideIn(config);

    return {
        api: [base('apps/api')?.env, base('apps/api')?.plugins?.includes('typescript')],
        legacy: base('apps/legacy'),
        mobileGlobals: '__DEV__' in (base('apps/mobile')?.globals ?? {}),
        webBrowser: base('apps/web')?.env?.browser,
    };
}

function rulesSeen(config: Config) {
    const base = baseOverrideIn(config);
    const scoped = (config.overrides ?? []).find(({ files }) => files.includes('apps/web/src/**'));

    return {
        jsPlugins: (base('apps/api')?.jsPlugins ?? []).length > 0,
        own: base('apps/api')?.rules?.['no-console'],
        scoped: [scoped?.rules, scoped?.plugins === base('apps/web')?.plugins],
        unset: base('apps/api')?.rules?.['no-undef-init'],
    };
}

function printing(config: Config) {
    return (config.overrides ?? [])
        .filter(({ rules }) => rules?.['no-console'] === 'off')
        .map(({ files, rules }) => ({ files, rules }));
}

describe('index.rulebook', () => {
    test.each(Object.entries(PROFILE_CONFIGS))(
        'the %s profile never lints the ground a spec stands on',
        (_name, profile) => {
            // Given - a profile a consumer names
            // Then - the four ground folders among the special folders @jterrazz/test reads are ignored wherever they sit
            expect(profile.ignorePatterns).toStrictEqual(
                expect.arrayContaining([
                    '**/__fixtures__/**',
                    '**/__expected__/**',
                    '**/__seeds__/**',
                    '**/__requests__/**',
                ]),
            );
        },
    );

    test('oxlintConfigAt — a monorepo — the root overrides come after the members’, each member override carries its member’s plugins', async () => {
        // Given - a monorepo whose root overrides a rule for a member's files, and a react member overriding a react rule of its own
        const root = workspace({
            'apps/web/studio.config.ts':
                "export default { kind: 'website', platform: 'react', typescript: { oxlint: { overrides: [{ files: ['src/**'], reason: 'the member decides', rules: { 'react/jsx-no-useless-fragment': 'off' } }] } } };\n",
            'apps/web/package.json': '{ "name": "web", "private": true }\n',
            'studio.config.ts':
                "export default { typescript: { oxlint: { overrides: [{ files: ['apps/web/src/**'], reason: 'the root decides', rules: { 'no-console': 'off' } }] } } };\n",
            'package.json': '{ "name": "ws", "private": true, "workspaces": ["apps/*"] }\n',
        });

        // When - the config is derived
        const config = await oxlintConfigAt(root);
        const overrides = (config.overrides ?? []).map(({ files, plugins, rules }) => ({
            files,
            plugins: plugins?.includes('react') === true,
            reactRule: rules?.['react/jsx-no-useless-fragment'],
            consoleRule: rules?.['no-console'],
        }));
        const ofMember = overrides.findIndex(({ files }) => files.includes('apps/web/src/**'));
        const ofRoot = overrides.findLastIndex(({ consoleRule }) => consoleRule === 'off');

        // Then - the member's own override leads with the react plugin it needs, and the root's override is the very last
        expect(overrides[ofMember]).toStrictEqual({
            consoleRule: undefined,
            files: ['apps/web/src/**'],
            plugins: true,
            reactRule: 'off',
        });
        expect([ofRoot === overrides.length - 1, ofMember < ofRoot]).toStrictEqual([true, true]);
    });

    test('oxlintConfigAt — a monorepo — a member’s override on its test files follows the rulebook’s override of every test file, so it wins', async () => {
        // Given - a monorepo whose react member relaxes a vitest rule on its own test files
        const root = workspace({
            'apps/web/studio.config.ts':
                "export default { kind: 'website', platform: 'react', typescript: { oxlint: { overrides: [{ files: ['src/**/__tests__/**'], reason: 'the member decides', rules: { 'vitest/max-expects': 'off' } }] } } };\n",
            'apps/web/package.json': '{ "name": "web", "private": true }\n',
            'package.json': '{ "name": "ws", "private": true, "workspaces": ["apps/*"] }\n',
        });

        // When - the config is derived
        const derived = await oxlintConfigAt(root);
        const overrides = derived.overrides ?? [];
        const ofRulebook = overrides.findLastIndex(
            ({ files, rules }) =>
                files.some((glob) => glob.startsWith('**/__tests__/')) &&
                rules?.['vitest/max-expects'] !== undefined,
        );
        const ofMember = overrides.findIndex(({ files }) =>
            files.includes('apps/web/src/**/__tests__/**'),
        );

        // Then - the rulebook's override of the test files comes first, the member's after it
        expect([ofRulebook !== -1, ofRulebook < ofMember]).toStrictEqual([true, true]);
    });

    test('oxlintConfigAt — a monorepo — each configured member is linted by its own profile inside its folder, a member without config is left to the root', async () => {
        // Given - a monorepo with a node member, a member without config, an expo member and a react member
        const root = workspace({
            'apps/api/studio.config.ts': "export default { kind: 'api', platform: 'node' };\n",
            'apps/api/package.json': '{ "name": "api", "private": true }\n',
            'apps/legacy/package.json': '{ "name": "legacy", "private": true }\n',
            'apps/mobile/studio.config.ts':
                "export default { kind: 'mobile', platform: 'expo' };\n",
            'apps/mobile/package.json': '{ "name": "mobile", "private": true }\n',
            'apps/web/studio.config.ts':
                "export default { kind: 'website', platform: 'react', typescript: { oxlint: { overrides: [{ files: ['src/**'], reason: 'r', rules: { 'react/jsx-no-useless-fragment': 'off' } }] } } };\n",
            'apps/web/package.json': '{ "name": "web", "private": true }\n',
            'studio.config.ts':
                "export default { typescript: { oxlint: { rules: { 'no-undef-init': { level: 'error', reason: 'r' } } } } };\n",
            'package.json': '{ "name": "ws", "private": true, "workspaces": ["apps/*"] }\n',
        });

        // When - the workspace config is built
        const config = await oxlintConfigAt(root);
        // Then - every configured member has its own base override and the config-less one has none
        expect(membersSeen(config)).toStrictEqual({
            api: [{ builtin: true, node: true }, true],
            legacy: undefined,
            mobileGlobals: true,
            webBrowser: true,
        });

        // Then - a rule the root sets and the member does not is switched off inside the member, a rule the member sets stays its own, its override is scoped to its folder with its plugins
        expect(rulesSeen(config)).toStrictEqual({
            jsPlugins: true,
            own: 'error',
            scoped: [{ 'react/jsx-no-useless-fragment': 'off' }, true],
            unset: 'off',
        });

        // Then - the ignored ground of each member is prefixed by its folder, after the root's own
        expect(config.ignorePatterns).toStrictEqual(
            expect.arrayContaining(['dist/**', 'apps/api/dist/**', 'apps/mobile/.expo/**']),
        );
        expect(config.ignorePatterns).not.toContain('apps/legacy/dist/**');
    });

    test('oxlintConfigAt — a settings file that does not resolve, a rule set apart with no reason and a folder platform nobody knows are each refused, naming the file', async () => {
        // Given - a unit declaring a kind that does not exist, one whose rule carries no reason, and one placing a folder on an unknown platform
        const unknownKind = workspace({
            'studio.config.ts': "export default { kind: 'bogus', platform: 'node' };\n",
            'package.json': '{ "name": "x", "private": true }\n',
        });
        const silentRule = workspace({
            'studio.config.ts':
                "export default { kind: 'api', platform: 'node', typescript: { oxlint: { rules: { 'no-debugger': 'off' } } } };\n",
            'package.json': '{ "name": "x", "private": true }\n',
        });
        const unknownPlatform = workspace({
            'studio.config.ts':
                "export default { kind: 'api', platform: 'node', typescript: { platforms: { scripts: { platform: 'cobol', reason: 'r' } } } };\n",
            'package.json': '{ "name": "x", "private": true }\n',
        });

        // When - each is derived
        const outcomes = await Promise.allSettled(
            [unknownKind, silentRule, unknownPlatform].map(
                async (root) => await oxlintConfigAt(root),
            ),
        );

        // Then - each is refused with the settings file named
        expect(
            outcomes.map(
                (outcome) =>
                    outcome.status === 'rejected' &&
                    String(outcome.reason).includes('studio.config.ts') &&
                    String(outcome.reason).includes(
                        'docs/reference/configuration.md#the-merge-order',
                    ),
            ),
        ).toStrictEqual([true, true, true]);
    });

    test('oxlintConfigAt — a unit whose manifest lists no member reads none, though a folder of it declares a platform of its own', async () => {
        // Given - an api whose manifest lists no `workspaces`, and a folder under apps/ that declares a website
        const root = workspace({
            'apps/web/studio.config.ts': "export default { kind: 'website', platform: 'react' };\n",
            'apps/web/package.json': '{ "name": "web", "private": true }\n',
            'studio.config.ts': "export default { kind: 'api', platform: 'node' };\n",
            'package.json': '{ "name": "ws", "private": true }\n',
        });

        // When - its config is derived
        const config = await oxlintConfigAt(root);

        // Then - no override is scoped to the member
        expect((config.overrides ?? []).some(({ files }) => files.includes('apps/web/**'))).toBe(
            false,
        );
    });

    test('oxlintConfigAt — a member’s override keeps the files it excludes, under the member’s folder, and a member sets no globals the profile does not', async () => {
        // Given - a monorepo whose api member brings a preset overriding a rule except in a generated folder
        const root = workspace({
            'apps/api/studio.config.ts':
                "export default { kind: 'api', platform: 'node', presets: [{ name: 'gen', package: 'gen', oxlint: { overrides: [{ files: ['src/**'], excludeFiles: ['src/generated/**'], rules: { 'no-console': 'off' } }] } }] };\n",
            'apps/api/package.json': '{ "name": "api", "private": true }\n',
            'package.json': '{ "name": "ws", "private": true, "workspaces": ["apps/*"] }\n',
        });

        // When - the workspace config is built
        const config = await oxlintConfigAt(root);
        const scoped = (config.overrides ?? []).find(({ files }) =>
            files.includes('apps/api/src/**'),
        );
        const base = (config.overrides ?? []).find(
            ({ files }) => files.length === 1 && files[0] === 'apps/api/**',
        );

        // Then - the exclusion follows the files, and the node member's base override names no globals
        expect([scoped?.excludeFiles, Object.keys(base ?? {}).includes('globals')]).toStrictEqual([
            ['apps/api/src/generated/**'],
            false,
        ]);
    });

    test('oxlintConfigAt — a member’s overrides end where the folder of a member it holds begins, whether that one is configured or not, and a member holding none excludes nothing', async () => {
        // Given - a member holding a configured member and one with no settings, its preset overriding a rule except in a generated folder, and a member that holds none
        const root = workspace({
            'apps/web/package.json': '{ "name": "web", "private": true }\n',
            'apps/web/studio.config.ts': "export default { kind: 'website', platform: 'react' };\n",
            'core/extension/package/package.json': '{ "name": "extension", "private": true }\n',
            'core/extension/package/studio.config.ts':
                "export default { kind: 'library', platform: 'node' };\n",
            'core/package.json': '{ "name": "core", "private": true }\n',
            'core/spec/package.json': '{ "name": "spec", "private": true }\n',
            'core/studio.config.ts':
                "export default { kind: 'library', platform: 'bun', presets: [{ name: 'gen', package: 'gen', oxlint: { overrides: [{ files: ['src/**'], excludeFiles: ['src/generated/**'], rules: { 'no-console': 'off' } }] } }] };\n",
            'package.json':
                '{ "name": "ws", "private": true, "workspaces": ["apps/*", "core", "core/extension/package", "core/spec"] }\n',
        });

        // When - the workspace config is built
        const config = await oxlintConfigAt(root);
        const overrides = config.overrides ?? [];
        const base = baseOverrideIn(config);
        const scoped = overrides.find(({ files }) => files.includes('core/src/**'));
        const held = ['core/extension/package/**', 'core/spec/**'];

        // Then - every override of the outer member leaves both folders out, after what it excluded itself; the inner member's own follows the outer's, and the members holding none exclude nothing
        expect({
            base: base('core')?.excludeFiles,
            inner: Object.keys(base('core/extension/package') ?? {}).includes('excludeFiles'),
            order:
                overrides.findIndex(({ files }) => files[0] === 'core/**') <
                overrides.findIndex(({ files }) => files[0] === 'core/extension/package/**'),
            reaching: overrides.filter(
                ({ excludeFiles, files }) =>
                    files.some((glob) => glob.startsWith('core/')) &&
                    !files.some((glob) => glob.startsWith('core/extension/package/')) &&
                    !held.every((folder) => (excludeFiles ?? []).includes(folder)),
            ),
            scoped: scoped?.excludeFiles,
            web: Object.keys(base('apps/web') ?? {}).includes('excludeFiles'),
        }).toStrictEqual({
            base: held,
            inner: false,
            order: true,
            reaching: [],
            scoped: ['core/src/generated/**', ...held],
            web: false,
        });
    });

    test('oxlintConfigAt — a cli’s declared commands alone write to the terminal and exit, by their path, and a name declares none', async () => {
        // Given - a cli declaring one command, and the same cli declaring none
        const manifest = '{ "name": "tool", "private": true }\n';
        const declaring = workspace({
            'app/engine/engine.bin.ts': '',
            'package.json': manifest,
            'studio.config.ts':
                "export default { kind: 'cli', platform: 'bun', typescript: { commands: { 'app/engine/engine.bin.ts': 'the engine' } } };\n",
        });
        const silent = workspace({
            'package.json': manifest,
            'studio.config.ts': "export default { kind: 'cli', platform: 'bun' };\n",
        });
        // When - each config is derived
        const [declared, undeclared] = [
            printing(await oxlintConfigAt(declaring)),
            printing(await oxlintConfigAt(silent)),
        ];

        const patterned = workspace({
            'package.json': manifest,
            'src/a.bin.ts': '',
            'studio.config.ts':
                "export default { kind: 'cli', platform: 'bun', typescript: { commands: { '**/*.ts': 'all', 'src/*.bin.ts': 'star', 'src/[a].ts': 'class', 'src/{a,b}.ts': 'braces', 'src/a?.ts': 'mark', '!src/a.ts': 'negation', 'src/@(a|b).bin.ts': 'extglob', 'src/+(a).bin.ts': 'extglob', 'src/missing.bin.ts': 'no file' } } };\n",
        });

        // Then - the one override that lets a module print names the declared path, no glob of a name does, and a key that is no file of the unit, a pattern or an extglob among them, switches no rule off
        expect(printing(await oxlintConfigAt(patterned))).toStrictEqual([]);
        expect([declared, undeclared]).toStrictEqual([
            [
                {
                    files: ['app/engine/engine.bin.ts'],
                    rules: { 'no-console': 'off', 'unicorn/no-process-exit': 'off' },
                },
            ],
            [],
        ]);
    });

    test.each(Object.entries(PROFILE_CONFIGS))(
        'the %s profile names its env, its JS plugins and its plugins',
        (_name, profile) => {
            // Given - a profile a member can be linted by
            // Then - each of the three a member's override carries is stated, so none is ever read as absent
            expect(
                [profile.env, profile.jsPlugins, profile.plugins].map((one) => one !== undefined),
            ).toStrictEqual([true, true, true]);
        },
    );
});
