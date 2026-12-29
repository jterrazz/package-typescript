# Architecture

Follow one `typescript check` through the package, and you know where everything lives. You need this page to change the toolchain. To use it, [Getting started](../start/getting-started.md) is enough.

## Two sides that never mix

`lint/` judges: every rule, every pass, every verdict a project can receive. `src/` runs: the command, the tools it starts, and what a project imports. Both are TypeScript, built into `dist/`, which is what ships.

```text
you type: typescript check
        │
        ▼
src/commands/   does this pass apply?
        │
        ├──▶ src/drivers/   one folder
        │    per outside tool
        │    (oxlint, knip, tsrs...)
        │
        └──▶ the checker program
             lint/kit/       runs
             lint/consumer/  judges
        │
        ▼
one report, one exit code
```

| Folder          | Holds                                                                                                |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| `lint/`         | Every judgement, and the kit that runs them                                                          |
| `src/commands/` | One folder per subcommand you can type                                                               |
| `src/drivers/`  | One folder per outside tool: the only code that starts it                                            |
| `src/presets/`  | The compiler options, the formatting, and the base settings of knip                                  |
| `src/standard/` | What every project is held to by default, as [data only](../reference/configuration.md#the-standard) |
| `src/`          | The entries: the `typescript` binary, `./oxfmt`, and the private `#` imports                         |

[Source layout](../reference/source-layout.md) says what each file and folder inside them does.

## One check, from start to end

Say you wrote a folder named `src/utils/` in your project.

1. **The command starts.** `src/typescript.bin.ts` loads `src/commands/main.ts`, which reads your command line and imports `check` alone. A refused flag never gets further.
2. **It decides what applies.** Is this a git repository? Does it publish a package? Up to fourteen passes answer yes, and all start at once.
3. **A driver starts each outside tool.** Oxlint, Knip and the compiler each run in a process of their own.
4. **The checker program judges the tree.** The Names pass reads your folders and refuses `src/utils/`, since a folder of that name collects everything that has no home.
5. **The command reports** each pass in a fixed order, whatever finished first, and exits `1`.

## The judging layer

`lint/` has the same tree in every repository that ships rules, and [the Names pass holds them to it](../reference/quality-checks.md#the-lint-tree). It is split by who must obey:

- **`consumer/`** is what every project using the package is held to. It ships.
- **`self/`** is what only this repository is held to. It never ships.
- **`kit/`** runs both, and knows neither. It is handed the rules it runs.

Entries sit at the root of `lint/`. They are the only place where rules and kit meet, and each is a module the package publishes or loads itself.

An import goes one way:

- `kit/` imports nothing of `consumer/`, `self/` or `src/`, so another package can write its own rules with the same kit;
- `consumer/catalogue/` is data at the bottom, and imports only `kit/` and `src/standard/`;
- `consumer/rulebook/`, `consumer/rules/` and `consumer/checks/` import the catalogue and `kit/`, never each other;
- inside `self/`, the same: the catalogue at the bottom, then `rules/`, `checks/` and `corpus/`, never each other;
- nothing that ships imports `self/`, and the shipped `lint/` reads nothing of `src/` but `src/standard/`;
- `src/` reaches `lint/` through the entries at its root and `kit/` alone, never a rule in `consumer/` or `self/`.

Each arrow is a law of the [library standard](../reference/configuration.md#the-standard), so a wrong import fails the Architecture pass at its line, here and in every package that keeps a `lint/` tree. [Source layout](../reference/source-layout.md#which-way-an-import-goes) has the finer cases, tests included.

### The rulebook

The lint rules are a list of decisions, not a config file. There is one fragment per plugin, and it states one decision per rule. A rule is `error`, or it is `off` with [one of five recorded reasons](../reference/lint-presets.md#the-five-reasons-an-off-may-carry). The package's own suite refuses a fragment that breaks this.

Three steps turn it into what oxlint reads:

1. `lint/consumer/rulebook/profiles.ts` says which fragments each profile carries;
2. `lint/kit/compiler/compile.ts` turns each fragment into a plain oxlint config, and merges them;
3. `lint/index.rulebook.ts` compiles the table and derives a project's config: the profile of its platform, each preset's rules, the project's own `typescript.oxlint`, and, in a workspace, each member's scoped to its folder.

`lint/index.oxlint.ts` is that derivation for one folder, `oxlintConfig(import.meta.url)`, which every project's `oxlint.config.ts` calls. Where that file is missing, `check` hands oxlint the private `#oxlint-standin` entry, which makes the same call on the project root. `#oxfmt-standin` does it for oxfmt. A settings file that cannot be read stops the run with an explanation, so neither oxlint nor your editor ever lints with a config nobody declared.

## The command

**The command decides whether a check applies. The checker decides what it says.** Whether a `.gitignore` exists, whether the folder is a repository, which members own a `specs/`: the command looks. What is wrong with that `.gitignore` takes parsing and rules, so a pass answers.

Most passes are processes of their own, started together, awaited, and reported in [one fixed order](../reference/quality-checks.md#the-passes). A pass whose answer is this package's own code, such as merging the knip config, runs inside the command as a function. A tool's own output is printed as the tool wrote it, oxlint's included.

An error a project can cause is thrown in four parts, `found: ... · why: ... · fix: ... · read: ...`, and its `read` is a heading of this manual. An error only the toolchain can cause is `invariant()`, and its message says the bug is ours. [The tests hold every error to one or the other](https://github.com/jterrazz/package-typescript/blob/main/docs/guides/test.md#who-a-rule-is-for).

### Commands and drivers

- **A subcommand you type is one folder**, `src/commands/<name>/`, entered by `<name>.command.ts`. What only it uses sits beside it.
- **An outside tool is one folder**, `src/drivers/<tool>/`. In the command's process, that is the only place where the tool is started, its binary found or its package imported.
- **A command calls a driver.** A driver calls no command, and no other driver.
- **The checker is a process of its own**, and `lint/` never reads `src/`. So the tools its passes need run through its own runner, `lint/kit/checker/tool-run.ts`.

The reason is the next upgrade: when a tool changes its flags, one folder changes with it. This repository's own suite refuses a process started anywhere else, a subcommand with no folder, and a folder with no command file. [Source layout](../reference/source-layout.md#the-subcommands) lists every subcommand and driver.

## Building this package

The package builds itself with the plan it ships to everyone else: `npm run build` derives the build from the manifest, as [`typescript build`](../reference/building.md) does for you. Git ignores `dist/` and npm publishes it, with the JSON presets beside it as they are written. Every entry of the `exports` and `imports` maps is an entry of the build, and carries the types generated from its source. Those types are the API reference; no other is generated.

There is one difficulty: on a fresh clone, the builder does not exist yet. So `npm run build` works in two gestures:

1. tsdown compiles `src/commands/build/self-build.ts` alone into `.artifacts/bootstrap/`;
2. that small program runs the real plan over the manifest.

The plan reads `studio.config.ts`, which imports this package by its own name: `@jterrazz/typescript/config` itself, and `@jterrazz/typescript/rules` through `@jterrazz/test/config`. No build of either exists yet, so `src/commands/build/own-sources.ts` first resolves that name to the sources, and a source's `.js` import to the `.ts` beside it. An old `dist/` is therefore never read. `specs/cli/build/fresh-clone.spec.ts` proves it on a copy of the tree that holds no build at all.

The package's own build writes source maps beside the JavaScript and type declarations for local coverage. Its npm archive excludes the maps, so the build emits no links to them. Applications built with the CLI still link to their source maps.

A build comes before every other gesture: `make lint` and `make test` run the built command.

## Two TypeScript compilers, on purpose

`tsrs`, a Rust port of TypeScript 7, checks every type ([ADR-038](../decisions/038-every-type-check-runs-on-the-one-native-compiler.md)):

- `typescript check` and `typescript tsc` run the launcher of the installed `tsrs` package.
- Oxlint uses the same package's `tsrs-lint`, with fast mode disabled.
- `typescript build` uses tsdown's `tsrs` generator on the entries of each build step. That generator API is experimental. A project scoped to those entries keeps tests out of the declaration files ([ADR-039](../decisions/039-a-librarys-declarations-are-emitted-by-the-native-compiler-over-what-its-entries-import.md)).
- `typescript mutation` opens the project once through `tsrs/sync`, and checks each mutant on a snapshot ([ADR-032](../decisions/032-the-mutant-checker-runs-on-the-native-compiler.md)).

The `typescript` dependency, version 6, stays for its JavaScript API, which `dependency-cruiser`, `eslint-plugin-perfectionist` and this package's own syntax readers call.

## The unit is the workspace package

A check that concerns one package measures from the nearest `package.json`, never from the repository. A monorepo root runs it once per member, and a project with one package is simply one run. `lint/kit/project/workspace-members.ts` answers whether the root is a monorepo, and who its members are, from the `workspaces` npm owns. Every caller asks it, because two guesses would one day differ. [Quality checks](../reference/quality-checks.md#in-a-monorepo) says which passes run once for the whole tree.

## Next

- [Develop](../guides/develop.md) shows where your change lands in these folders.
- [Source layout](../reference/source-layout.md) is the inventory, file by file.
- [Rules kit](../reference/rules-kit.md) lets another package write rules the same way.
