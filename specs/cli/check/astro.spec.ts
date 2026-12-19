import { directory } from '@jterrazz/test';
import { describe, expect, test } from 'vitest';

import { astroStub, astroStubFailingCheck, astroStubFailingSync } from '../__setup__/astro.js';
import { onlyPasses } from '../__setup__/check-passes.js';
import { repository } from '../__setup__/repository.js';
import { cli } from '../cli.specification.js';

// outside: the Astro pass runs the consumer's `astro check`, so the project carries a binary where npm would put one, under node_modules/, which no fixture can hold.

const site = cli
    .with({ env: onlyPasses('oxfmt', 'astro') })
    .fixture(directory('../__fixtures__/astro/site/'))
    .prepare(repository)
    .prepare(astroStub);

describe('astro', () => {
    test('oxfmt reports the malformed template alongside the other project files', async () => {
        // Given - a site whose template passes its own checker
        // When - the formatter and the template checker run
        const result = await site.exec('check');

        // Then - the file is in the formatter's report
        expect(result.exitCode).toBe(1);
        expect(result.stdout.text).toContain('src/page.astro');
        expect(result.stdout.text).toContain('Some checks failed, first Oxfmt Check');
    });

    test('the site stays formatted on the check after a fix', async () => {
        // Given - the same site, fixed by the project formatter
        // When - both passes run again
        const result = await site.exec(['fix', 'check']);

        // Then - the template and the rest of the site agree with the formatter
        expect(result.exitCode).toBe(0);
        expect(result.file('src/page.astro').content).toBe('<p class="wide">hello</p>\n');
        expect(result.stdout.text).toContain('Astro Check');
    });

    test('runs in the workspace member that declares astro, though the root declares no platform', async () => {
        // Given - a workspace whose one member is a website on astro, with a badly shaped template, astro hoisted to the root
        // When - the Astro pass runs at the workspace root
        const result = await cli
            .with({ env: onlyPasses('astro') })
            .fixture(directory('../__fixtures__/astro/workspace/'))
            .prepare(astroStubFailingCheck)
            .exec('check');

        // Then - it ran the member's checker and refused the member's template
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toMatch(`
             START  Running quality checks

             RUN  Astro Check

            packages/site
            astro-check-ran
            ✗ Failed with exit code 1 ({{duration}})

             END  Finalizing quality checks

            ✗ Some checks failed, first Astro Check: packages/site
        `);
    });

    test('type-checks a module importing the types astro sync writes, which a fresh clone lacks', async () => {
        // Given - a website on astro whose middleware imports astro:middleware, and no .astro/ folder yet
        const result = await cli
            .with({ env: onlyPasses('typescript') })
            .fixture(directory('../__fixtures__/astro/synced/'))
            .prepare(astroStub)
            .exec('check');

        // Then - astro sync ran first, so the module types resolve and the check passes
        expect(result.exitCode).toBe(0);
        expect(result.file('.astro/types.d.ts').exists).toBe(true);
    });

    test('lints a module importing the types astro sync writes, which a fresh clone lacks', async () => {
        // Given - the same middleware, no .astro/ folder yet, and the type-aware lint alone
        const result = await cli
            .with({ env: onlyPasses('oxlint') })
            .fixture(directory('../__fixtures__/astro/synced/'))
            .prepare(astroStub)
            .exec('check');

        // Then - astro sync ran first, so no rule read the imported call as error typed
        expect(result.exitCode).toBe(0);
        expect(result.file('.astro/types.d.ts').exists).toBe(true);
    });

    test('fails the lint with the report when astro sync fails, and lints nothing past it', async () => {
        // Given - the same middleware, and an astro whose sync fails
        const result = await cli
            .with({ env: onlyPasses('oxlint') })
            .fixture(directory('../__fixtures__/astro/synced/'))
            .prepare(astroStubFailingSync)
            .exec('check');

        // Then - the lint prints the sync's report in place of any rule's
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toMatch(`
             START  Running quality checks

             RUN  Oxlint Check

            astro-sync-failed
            ✗ Failed with exit code 1 ({{duration}})

             END  Finalizing quality checks

            ✗ Some checks failed, first Oxlint Check: astro-sync-failed
        `);
    });

    test('fails the type check and the Astro pass alike, each with the report, when astro sync fails, and checks nothing past it', async () => {
        // Given - the same middleware, and an astro whose sync fails
        const result = await cli
            .with({ env: onlyPasses('typescript', 'astro') })
            .fixture(directory('../__fixtures__/astro/synced/'))
            .prepare(astroStubFailingSync)
            .exec('check');

        // Then - both passes print the sync's report, and neither the type check nor astro check ran
        expect(result.exitCode).toBe(1);
        expect(result.stdout).toMatch(`
             START  Running quality checks

             RUN  TypeScript Check

            astro-sync-failed
            ✗ Failed with exit code 1 ({{duration}})

             RUN  Astro Check

            astro-sync-failed
            ✗ Failed with exit code 1 ({{duration}})

             END  Finalizing quality checks

            ✗ Some checks failed, first TypeScript Check: astro-sync-failed
        `);
    });
});
