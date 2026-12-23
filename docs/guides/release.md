# Release

Publish a new version of `@jterrazz/typescript` to npm, and pick the right number. That package is all this repository ships: no service, no image.

Merging to `main` publishes nothing. It runs `.github/workflows/check.yaml`, which installs, builds, lints and tests. A green `main` could be published. A person decides when it is.

## Publish it

Steps 2 to 4 are the maintainer's.

1. **Merge the change** to `main`, and wait for its Check run to pass.
2. **Bump the version** in a commit of its own, `chore(release): X.Y.Z`. It changes `version` in `package.json` and the lockfile, and nothing else. Never do it in a feature branch: two branches would claim the same number.
3. **Rehearse on Linux** with `make rehearse`. It runs the checks on that commit [as the publishing machine will](../reference/commands.md#a-rehearsal-on-linux), and must exit 0.
4. **Tag `vX.Y.Z` and create the GitHub Release.** This is the one act that publishes.
5. **The rest is automatic.** `.github/workflows/publish.yaml` runs `make build` and sends `dist/` to npm, signed with its provenance.

## Which number moves

Ask one question: must a project change how it uses the package, or does the package change how the project runs? Then it is a major. A stricter rule is neither. It changes what your code is allowed to look like, which is the job.

| Change                                                   | Number |
| -------------------------------------------------------- | ------ |
| a new command, a new export subpath, a new `check` pass  | minor  |
| a new rule inside an existing pass                       | minor  |
| a preset rule that starts failing code that used to pass | minor  |
| a removed command, a removed export, a renamed preset    | major  |
| a config file the consumer must rewrite to keep working  | major  |
| a fix that makes a gate stop lying                       | patch  |

A new check may turn a project red, and that is still a minor. There is no warning period: a rule worth shipping is worth failing on. A project that cannot fix everything at once [records its debt](adopt-a-stricter-release.md#the-two-gestures) and pays it at its own pace, instead of delaying the bump.

## What each major asked for

This section keeps only what made a version major. The notes of each version are on its GitHub Release.

### 10.0.0: the presets became profiles

A major on the fifth row, and on nothing else. The rulebook got far stricter and the type-aware rules started running for the first time, and neither of those is what makes the number move: what does is that the four framework presets became six profiles, so every consumer rewrites the `import` line of its `oxlint.config.ts` and the `extends` of its `tsconfig.json`. A consumer that did not touch its config would resolve a name that is no longer there.

### 11.0.0: a project declares what it is

A major on the fourth and fifth rows. A project now declares what it is, and every config follows from that declaration, so a 10.x consumer rewrites:

- its `oxlint.config.ts`, which composed profiles, into a `studio.config.ts` that declares its `kind` and `platform` ([Getting started](../start/getting-started.md#1-declare-what-the-project-is)); `typescript fix` then writes the derived `oxlint.config.ts`, `oxfmt.config.ts` and `tsconfig.json`;
- a `knip.json` into `typescript.knip`, and a `tsdown.config.ts` into the manifest's targets or a module named for how it is loaded: `typescript bundle` is gone, and `typescript build` derives what it compiles ([Building](../reference/building.md#the-entries));
- `studio.baseline.json` and `oxlint-suppressions.json` into `.studio/`, where `typescript baseline` writes them again;
- a Makefile chaining `@jterrazz/test`'s own check bin into `presets: [test()]`, run by `typescript check`, `fix` and `baseline`;
- a `typescript.generated` key, which 11.0.0 removed, into `typescript.roots.<folder>` written `{ reason, verbatim: true }`; the file now fails at load on a key no release reads ([Adopt a stricter release](adopt-a-stricter-release.md#what-a-major-newly-judges-said-once));
- each published entry's source onto [the entry grammar](../reference/quality-checks.md#the-entry-grammar), `index[.<subpath>].ts` and `<name>.bin.ts`.

### 12.0.0: the files are named `studio`

A major on the fifth row, and on nothing else. The ecosystem's substrate is named `studio` now, and `jterrazz` names only its owner, so the toolchain's own files follow: an 11.x consumer renames `jterrazz.config.ts` to `studio.config.ts` and the `.jterrazz/` folder to `.studio/`, and changes no line inside either. The skill is `studio-typescript`. The rulebook's plugin keeps its name, `jterrazz-typescript`, since it is the package's, and so does every suppression that names one of its rules.

### 13.0.0: the pages are judged by their own package

A major on what it stops judging. The Docs (layout) and Markdown (prose) passes, the `./docs` export, the `docs-layout` command and the `typescript.markdown` setting are gone, for the reasons of [ADR-043](../decisions/043-the-documentation-gate-is-a-package-of-its-own.md). A consumer installs `@jterrazz/documentation`, lists `docs()` in its `presets` and imports `auditDocs` from there. A project that does neither has its pages judged by nothing.

## Next

- [Adopt a stricter release](adopt-a-stricter-release.md) is the other side: a project taking the version you just published.
- [Install an unreleased build](install-an-unreleased-build.md) proves a release on real projects before step 4.
