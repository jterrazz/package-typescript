# Adopt a stricter release

You bumped `@jterrazz/typescript`, and a project that was green is now red. Take it back to green in the pull request that makes the bump.

That is expected. A stricter rule is [a minor release](release.md#which-number-moves), so a caret range brings it to you like any other update. Whatever the bump needs, a moved config or a recorded debt, belongs in that same pull request: a follow-up leaves the project red for everyone else.

## Do it

1. **Update**, then run `npx typescript doctor`. It names a tool that is too old, a browser that is missing, and the setting a new default changed.
2. **Is it a major?** [Which number moves](release.md#which-number-moves) names the files it asks you to rewrite.
3. **Run `npx typescript fix`**, then `npx typescript check`. Fix what is quick.
4. **Run `npx typescript baseline`** if something is left. It records the rest, in the same commit as the bump.

## The two gestures

Two commands do the work, and both run in your project:

```bash
typescript doctor     # what is installed, against what this release asks for
typescript baseline   # record the debt, so each count may only fall
```

`doctor` is the first read after a bump. It prints one row per tool (node, `tsrs`, the TypeScript JS API, oxlint, oxfmt, knip, dependency-cruiser, ls-lint) with what is installed, what this package declares, and a verdict. A tool OLDER than its range fails, because a gate running an older linter enforces an older rulebook without saying so; a tool NEWER only warns, since a version ahead of its range may be perfectly fine and the toolchain does not get to decide that. Every number is read off an installed package's own manifest rather than a lockfile or a `--version` flag: that is the one place that cannot disagree with what node will load.

### The provider pinned to its runner

Do you test in a browser with vitest? Then two packages must have exactly the same version. `@vitest/browser-playwright` is published from vitest's own repository and carries vitest's version, so a provider even a patch away from the runner loads a second copy of vitest's internals. It then fails inside the browser, with an error that never mentions versions. When the lockfile resolves the provider at all, `doctor` prints both versions and fails the run unless they are exactly equal: a lockfile says what a fresh install will resolve, where a declared range says only what was allowed. It reads `package-lock.json`, `npm-shrinkwrap.json` and `bun.lock`. The last is JSON once its trailing commas are dropped, and its `packages` map opens each entry on the `name@version` the install resolved. `pnpm-lock.yaml`, `yarn.lock` and the binary `bun.lockb` are not parsed here, and a project declaring the provider under one of them, at its root OR in any workspace member (browser mode belongs to whichever package runs it), is told so rather than passed over.

### The browser build on the machine

Each version of Playwright wants its own Chromium. On a machine with three versions, the newest one's browser may never have been installed, and your tests fail for a reason that has nothing to do with them. `doctor` reads `playwright-core/browsers.json` from the project, looks for each `chromium` and `chromium-headless-shell` revision in the folder Playwright keeps its browsers in (`PLAYWRIGHT_BROWSERS_PATH`, else the cache of the platform), prints one row per build, and fails naming the missing ones; `npx playwright install chromium`, run in the project, provisions the revision that project resolves. A project that resolves no Playwright prints no such section.

### Where each setting comes from

Last, `doctor` prints the settings `studio.config.ts` resolves to, of the root and of each workspace member, one per line beside the file it comes from: a file of a package's standard, a preset, or the project's own ([Configuration § The merge order](../reference/configuration.md#the-merge-order)). A bump that changed a default shows there, under the file that now sets it.

### The debt, recorded

`baseline` is the second command, needed only where the bump lands red. It records the lint debt in oxlint's `.studio/oxlint-suppressions.json` and the Architecture and Names passes' in the `typescript` section of `.studio/baseline.json`. From then on each owner refuses any count going up, a rule nobody recorded, and an entry that fell or reached zero, so both files only ever shrink. [The ratchet](../reference/quality-checks.md#the-ratchet) has the exact rules.

## What a major newly judges, said once

A major can read files the one before ignored. These are the ones that surprise, from 11 on:

- **Astro islands are mutated.** The `.tsx` of a hydrated island belongs to the verdict; move its logic into `.ts` modules under module tests, and compare the markup whole by a spec ([Quality checks § What each kind leaves unmeasured](../reference/quality-checks.md#what-each-kind-leaves-unmeasured)).
- **Go comments are read and reported.** The Comments pass reads `.go` files with Go's shapes; `fix` deletes none, so sort the reported ones by script, as a migration sorts the `.ts` ones.
- **Manifest keys are known.** A key neither npm nor the family reads is refused; a credit or a fork's origin moves to the README.
- **The pages are `docs()`'s to judge.** 13.0.0 no longer reads a repository's `docs/` nor its Markdown. Install `@jterrazz/documentation`, list its preset, `presets: [docs()]`, and record its debt with `typescript baseline`: the entries `docs/` and `markdown/` leave the `typescript` section of `.studio/baseline.json` for a section `docs` of their own. Delete `typescript.markdown` from `studio.config.ts`, and import `auditDocs` from `@jterrazz/documentation`.
- **Settings keys are known.** `typescript.generated` is gone, and a key a release removed now fails the file at load, before any pass runs, in four parts. Its replacement is `typescript.roots.<folder>` written `{ reason, verbatim: true }`.

## After the bump

`check` reports each `Unused oxlint-disable directive` a rule a release turned off leaves behind (`jsx-a11y/prefer-tag-over-role` was one): delete the directive, and never arm the rule again for it.

## Next

- [Quality checks](../reference/quality-checks.md) explains each finding the bump brought.
- [Install an unreleased build](install-an-unreleased-build.md) lets you meet the next release before it is published.
