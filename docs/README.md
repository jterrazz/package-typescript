# Documentation map

Every page of the manual, by what you came to do. New here? The [README](../README.md) says what the toolchain is and shows it at work.

## Start

- [Getting started](start/getting-started.md): from an empty folder to a green `typescript check`, in five steps.

## Do something

With your own project:

- [Bring it to an existing project](guides/adopt-on-existing-code.md): turn the checks on without fixing years of code first.
- [Set up a monorepo](guides/set-up-a-monorepo.md): several packages, one command at the root.
- [Check a repository with no code](guides/check-a-repository-with-no-code.md): articles, YAML, another language.
- [Set up your editor](guides/set-up-your-editor.md): the same findings as you type.
- [Adopt a stricter release](guides/adopt-a-stricter-release.md): a version bump failed your checks.
- [Triage a survivor](guides/triage-a-survivor.md): `typescript mutation` says a test missed something.

With this package:

- [Develop](guides/develop.md): change the toolchain, from the first build to the last check.
- [Test](guides/test.md): which suite proves your change, and which rules stay home.
- [Write a spec](guides/write-a-spec.md): prove the command on a small project, in one document.
- [Install an unreleased build](guides/install-an-unreleased-build.md): try a release on your projects before it is published.
- [Release](guides/release.md): publish it, and pick the number.

## Understand

- [The ideas](concepts/ideas.md): the four ideas that carry the toolchain, told through one project.
- [Architecture](concepts/architecture.md): follow one check through the package.
- [The composition root](concepts/the-composition-root.md): build a hexagonal application in one place.

## Look up

- [Commands](reference/commands.md): every command, its flags, and the page that explains it.
- [Configuration](reference/configuration.md): everything `studio.config.ts` can say.
- [Quality checks](reference/quality-checks.md): every pass of `check` and `fix`, and what makes it fail.
- [Lint presets](reference/lint-presets.md): every lint rule, and why it is on or off.
- [Building](reference/building.md): what `build` compiles from your `package.json`.
- [Glossary](reference/glossary.md): the words of this manual, one meaning each.
- [Rules kit](reference/rules-kit.md): write rules for your own package with the same kit.
- [Source layout](reference/source-layout.md): what each folder of this package holds.
- [Test suites](reference/test-suites.md): what each suite of this package proves, and how.

## Find one answer

A finding ends with `read:`, the address of the section that explains it. For the rest:

| You want to                            | Read                                                                             |
| -------------------------------------- | -------------------------------------------------------------------------------- |
| Leave a path out of the checks         | [Leaving a path out](reference/quality-checks.md#leaving-a-path-out)             |
| Silence one line, with its reason      | [Suppressions](reference/quality-checks.md#the-suppressions-directives-pass)     |
| Turn a lint rule off for the project   | [The lint rules](reference/configuration.md#the-lint-rules)                      |
| Know why a rule is on or off           | [The catalogue](reference/lint-presets.md#the-catalogue)                         |
| Keep a folder of your own at the root  | [A root beside the spine](reference/quality-checks.md#a-root-beside-the-spine)   |
| Hold imports to a layer map            | [Architecture pass](reference/quality-checks.md#the-architecture-layer-map-pass) |
| Add a compiler option                  | [The `typescript` section](reference/configuration.md#the-typescript-section)    |
| Quiet knip on a dependency or a path   | [Unused code](reference/lint-presets.md#unused-code-knip)                        |
| Set a preset's law aside               | [Setting a law aside](reference/configuration.md#setting-a-law-aside)            |
| Run it in CI, or read it from a script | [Flags and exit codes](reference/quality-checks.md#flags-and-exit-codes)         |
| See what a major release asks of you   | [Which number moves](guides/release.md#which-number-moves)                       |

## Decisions

[Decision records](decisions/) say why the package is built this way, numbered in the order they were taken.

One page stays out of the npm package: [Test](guides/test.md), because it names rules no project receives. The other pages link to it on GitHub.
