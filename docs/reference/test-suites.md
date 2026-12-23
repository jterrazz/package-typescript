# Test suites

What each suite of this package proves, where it lives and what it runs. To write a spec, start with [Write a spec](../guides/write-a-spec.md).

## Three projects, three speeds

`@jterrazz/test` reads the projects off the tree and derives `vitest.config.ts`. `studio.config.ts` states only what differs for `cli`.

| Project | Runs                                                                                | Speed                                                                  |
| ------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `unit`  | The module tests of `src/` and `lint/`, and `specs/surface/`                        | Milliseconds, or seconds where a script is run as `check` runs it      |
| `lint`  | `specs/lint/`: a rule over a tree                                                   | A second or two: one pass or one oxlint run per case                   |
| `cli`   | `specs/cli/`, `specs/kinds/` and `specs/shapes/`: the built command                 | Seconds, in real processes                                             |

The suffix says which project a file belongs to. A `*.test.ts` is a module test, in the `__tests__/` beside its module, or a file of the repository suite. A `*.spec.ts` or a `<case>.spec.yaml` proves the assembled product, under `specs/`.

### The time a `cli` test may take

300 seconds, set by `timeout` in `studio.config.ts`, where every other test has 30. Such a test runs the compiler, the linter, knip and every tree check, beside the other files of the project. Its duration says more about the machine's load than about the run, so a budget cut to an idle machine fails a correct test on a busy one. A run that hangs still fails.

For the same reason, the long files stay whole. The processor sets the total time, so cutting files would buy nothing, while running only the passes a spec proves does. No install is cached between runs either: a sandbox copies the tarball this run packed, which no lockfile names, and a cache would serve yesterday's toolchain.

## Where a rule is proved

- **One file at a time**: a module test on `ruleTester()`, which refuses an invalid case that states no line and column. Example: `lint/consumer/rules/comments/__tests__/comment-no-longer-than-its-function.test.ts`. [Rules kit](rules-kit.md#testing-a-rule) shows how.
- **Over a tree**: a lint spec, `specs/lint/<subject>/<aspect>.spec.ts`, on `specification.lint()`. It compares the whole report, every finding at its `file:line:column`, with its explanation.
- **In the command**: `specs/cli/check/`, for what belongs to the command itself. Which passes run, what they print, the ratchet, the drift report, the exit code, and how a preset declared in `studio.config.ts` reaches the passes (`presets-declared.spec.yaml`).

The lint specs have five runners:

| Runner                              | What it runs                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| `comments-lint`                     | The oxlint plugin as it ships                                                 |
| `names-lint`, `architecture-lint`   | The two passes, as the checker runs them                                      |
| `preset-lint`                       | The base preset's laws alone, through `presetChecks`                          |
| `declared-preset-lint`              | The same, beside a preset and a repository's own additions                    |

Whether a test should exist at all is `@jterrazz/test`'s to say, in its [conventions](https://github.com/jterrazz/package-test/blob/main/docs/concepts/conventions.md).

## What the module tests start

Pure functions are proved here: the config merge (`lint/kit/compiler/__tests__/compile.test.ts`), the rulebook's builders (`lint/kit/compiler/__tests__/decision.test.ts`), and what a tree is judged on (`lint/consumer/checks/__tests__/names.universal.test.ts`). They start no process, with these exceptions:

| Process                  | Why                                                                                                 | Where                                                                                                                       |
| ------------------------ | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `make`, over stubs       | Proves the `fix` recipe                                                                             | `specs/surface/package/`                                                                                                    |
| `npm pack` and `tar`     | Reads the tarball as you receive it, and runs its binary once over an empty folder                  | `specs/surface/package/`                                                                                                    |
| `npm pack --dry-run`     | Proves that the rules that stay home are left out                                                   | `lint/self/corpus/__tests__/audience.test.ts`                                                                               |
| The native compiler      | Type-checks a mutant, and reads a tree's first error                                                | `src/drivers/tsc/__tests__/mutant-checker.test.ts`, `src/drivers/tsc/__tests__/compile-error.test.ts`                       |
| `git`                    | Reads the tree across index moves and live edits, and drops a build folder the index tracks         | `lint/kit/project/__tests__/git-tree.test.ts`, `lint/kit/project/__tests__/project-files.test.ts`                           |

## The repository suite

`specs/surface/` reads this package's own tree, not one module, so its tests have no module to sit beside and no runner to go through.

- `specs/surface/package/` reads what npm would publish: the split between rules that ship and rules that stay home, the links, the `fix` recipe, and every TypeScript example of the README, the manual and the skill. Each example is compiled in a folder of its own, under the file name its first line gives, against the package that was just built.
- `specs/surface/rulebook/` reads the decisions of every profile at once, through oxlint and oxfmt themselves.
- `resolved-config/`, `fixpoint/`, `module-augmentation/` and `tsconfig/`, under `specs/surface/`, each stand on goldens or fixtures of their own.

They share `specs/__setup__/rulebook.ts` and `specs/__fixtures__/astro-package/` with the `cli` suites that drive the same tools. Their files are `.test.ts`, and `unit` collects them. `@jterrazz/test` calls such a folder a repository suite, the third door: `specification-test-uses-its-runner` and `specification-folder-has-its-runner` do not reach it, and `specs-at-declared-depth` still judges its shape.

## The seven suites of the rulebook

`check` loads a preset from the project's `node_modules`, and a copied fixture has none. So these suites drive the tools directly. The first five live in `specs/surface/`. The last two, `behaviour` and `install-matrix`, take the project's view, in `specs/cli/preset/`.

| Suite                 | What it claims                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `resolved-config`     | Each profile resolves to the rules its golden records, marker by marker                                                                    |
| `rule-surface`        | Every non-nursery rule of every loaded plugin is decided, every type-aware one too, with no `categories`; an `unsafe` mark sits on a fixer plain `--fix` applies |
| `fixpoint`            | The fixes of oxlint and oxfmt settle: no rule fights the formatter                                                                         |
| `exclusive-pairs`     | Every `off` of kind `exclusive` names a rule that really is on, and conflicts                                                              |
| `module-augmentation` | A `declare module` block keeps the interface that merges, and its `export {}`                                                              |
| `behaviour`           | A fixture written to break rules reports exactly the findings it should                                                                    |
| `install-matrix`      | One project per platform installs under strict pnpm and checks green                                                                       |

The other suites of `specs/cli/preset/`, and `specs/surface/tsconfig/`, prove how a preset composes, resolves and loads, not what it decides. `behaviour` runs oxlint itself, an exception to `cli-runs-the-product-binary` that `oxlint.specification.ts` states.

### The install matrix

Seven tiny projects, each the smallest honest user of one platform: a manifest, a `studio.config.ts`, the derived files, one source file and one test. A platform whose preset compiles JSX (react, next, astro, expo) adds one component, typed by React's own declarations. They live in `specs/cli/preset/__fixtures__/install-matrix/<platform>/`. The folder name is the platform, so a new platform gets its project by existing.

The `astro` project declares `astro`, because the preset it extends stands on Astro's. The runner links a stand-in, `specs/__fixtures__/astro-package/`: Astro's strict tsconfig, and a CLI whose `check` has no template to refuse. It lies at the project's root, and again beside the package in the sandbox's store, which sits outside the project where pnpm's would sit inside.

## One form for every report

Oxlint picks its form from its host: GitHub commands under `GITHUB_ACTIONS`, one compact line under an AI agent, a framed rendering elsewhere.

- **`ONE_FORM`**, from `specs/cli/__setup__/oxlint-forms.ts`, is what `cli.specification.ts` and `oxlint.specification.ts` give every run: the compact line, with every other variable oxlint reads for its form unset, `CI` and `GITHUB_ACTIONS` among them, unless a chain states another.
- **The rulebook suites** read `--format=json` through `diagnosticsOf`.
- **`specs/cli/check/oxlint-report.spec.ts`** proves once that in each form, over a file breaking a rule of every frame shape, the pass prints what oxlint prints alone.
- **`specs/cli/check/github-report.spec.ts`** sets `GITHUB_ACTIONS=true` to read [the toolchain's own GitHub form](quality-checks.md#on-a-github-runner). Every other runner that reads a terminal's report states it unset (`TERMINAL_REPORT`, `terminalEnvironment()`).

## The package as you install it

What you get is the tarball, not `dist/`. The `cli` project packs the checkout once per run (`specs/cli/__setup__/packed/per-run.ts`, through `specs/__setup__/packed/pack.ts`) and unpacks it at `PACKED_PACKAGE`. Every install sandbox copies that tree: the split install, the strict pnpm one, the install matrix, and the toolchain whose versions a drift or doctor spec forges. A file the manifest forgets to publish therefore fails here as it would fail for you.

`packed-cli.specification.ts` lays `node_modules/` as `npm install` leaves it: the package from the tarball, then every package its `dependencies`, `optionalDependencies` and required `peerDependencies` reach, and those the project declares, each binary linked into `.bin/`. A devDependency of this checkout is not there, so an import the package forgot to declare fails. Four folders of `specs/cli/` use it:

| Folder       | What it proves                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `node`       | Every target of the exports map loads under its condition, with the names it publishes                                               |
| `tsc`        | A module compiles against the published types, and every call it must refuse is refused, under an `@ts-expect-error`                |
| `typescript` | `check` and `fix` run from the linked binary                                                                                         |
| `oxfmt`      | The installed preset formats a project                                                                                               |

## One project per kind

`specs/kinds/<kind>/__fixtures__/<kind>/` is a project written as a person writes one: a manifest, the declaration, sources and tests, pages and a `Makefile`, and none of the files `fix` derives. `specs/kinds/__setup__/specimen.ts` installs both packages of the family in it, makes it a repository, then runs `typescript fix`, the build where the toolchain builds the kind, `typescript check`, and the project's tests, as `<kind>.spec.ts` names them.

The kind's other platforms, `__fixtures__/<kind>-<platform>/`, are lighter and belong to `platforms.spec.ts`: `fix`, then `check`, with a build between only where the check judges what a published package builds. [Configuration](configuration.md#kind-and-platform) has the matrix, generated from these specs. `lint/self/corpus/__tests__/kind-matrix.test.ts` fails a kind with no project here, and a project for no declared kind.

A monorepo is no kind, so its project sits beside them, at `specs/shapes/monorepo/`. Its root lists one library member and keeps no `studio.config.ts`.

This repository installs itself the same way (`file:.`), and `@jterrazz/test` loads `@jterrazz/typescript/rules` from that copy. `install-self` lays it again from the current build before `make lint` and `make test`, so nothing is judged by an older install.

## What keeps the home rules home

A rule is for every project, or for this repository alone. Four proofs hold the split:

- **The catalogue** (`lint/self/corpus/__tests__/audience.test.ts`). Every row declares its audience, and sits on one channel under an id of its own. Every profile is compiled from consumer fragments alone. The consumer checker rows are exactly the passes the command declares, `CHECK_PASSES`. A shipped module refuses as often as its runtime rows say, counted from its text: a throw of an error it builds, a `reject(`, an `exit(` with anything but 0. A rethrow, and an error built on one line and thrown by name on another, are not counted. Each home row's file exists, holds the names the row gives, and is not published.
- **The tarball**, read by content and never by name. No test ships. Every file the exports map names is there, loads, and reaches consumer rules alone; a `*` matches as Node matches it, `/` included. Every rule the six profiles state is a consumer decision of the catalogue, at that level. Every module is imported and every fragment it builds is consumer. Every command the package installs runs over an empty folder: bare, with every variable the modules read naming a pass, then with each flag it spells followed by a pass. It reports the same passes and verdict each time. No file holds the id, the names or the file name of a home rule, nor declares its audience.
- **The builder calls**, read in the source the bundle is made from. Every call to `fragment()` hands it an object literal whose `audience` is a string literal, with no spread. A namespace import, a re-export of `lint/kit/compiler/decision.ts`, or the builder passed on as a value fails.
- **The links.** A relative link of a published file must land in the tarball. The map, `docs/README.md`, is the one exception, since it lists every page.

What they cannot see is a choice read from a file of your own project, and a fragment-shaped object built without the builder is caught by the import walk alone.

## Related

- [Test](https://github.com/jterrazz/package-typescript/blob/main/docs/guides/test.md) lists the home rules themselves.
- [Source layout](source-layout.md) says what the folders under test hold.
