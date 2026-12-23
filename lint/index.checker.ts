import process from 'node:process';
import { pathToFileURL } from 'node:url';

import { BASELINE_SECTION, basePresetsOf } from './consumer/catalogue/preset.js';
import { runChecker, runContribution } from './kit/checker/checker.js';
import { KIT_COMMANDS } from './kit/checker/kit-commands.js';
import type { Held, Passes } from './kit/checker/pass.js';

const PASSES: Passes = Object.freeze({
    async comments() {
        const { comments } = await import('./consumer/checks/comments.js');

        return comments;
    },
    async config() {
        const { config } = await import('./consumer/checks/config.js');

        return config;
    },
    async architecture() {
        const { architecture } = await import('./consumer/checks/architecture.js');

        return architecture;
    },
    async drift() {
        const { drift } = await import('./consumer/checks/drift.js');

        return drift;
    },
    async gitignore() {
        const { gitignore } = await import('./consumer/checks/gitignore.js');

        return gitignore;
    },
    async names() {
        const { names } = await import('./consumer/checks/names.js');

        return names;
    },
    async publish() {
        const { publish } = await import('./consumer/checks/publish.js');

        return publish;
    },
    async secrets() {
        const { secrets } = await import('./consumer/checks/secrets.js');

        return secrets;
    },
    async suppressions() {
        const { suppressions } = await import('./consumer/checks/suppressions.js');

        return suppressions;
    },
});

const HELD: Held = Object.freeze({
    lower: 'typescript fix',
    passes: Object.freeze(['architecture', 'names']),
    read: 'docs/reference/quality-checks.md#what-studiobaselinejson-still-holds',
    record: 'typescript baseline',
    section: BASELINE_SECTION,
});

const [first, module = '', ...rest] = process.argv.slice(2);

if (import.meta.main && first === '--preset') {
    await runContribution(await import(pathToFileURL(module).href), basePresetsOf, rest);
} else if (import.meta.main) {
    await runChecker({ commands: KIT_COMMANDS, held: HELD, passes: PASSES, base: basePresetsOf });
}
