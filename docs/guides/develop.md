# Develop

Change the toolchain itself: build it, see your change, and take it to the check that comes before a commit.

## Your first change

1. **Get it running.**

    ```bash
    make install
    make build
    ```

    You need Node 24 or later. The build comes first because this package checks itself with its own command.

2. **Change something small**, such as the `says` of a command in `src/commands/surface.ts`.

3. **See it.**

    ```bash
    make build
    node dist/typescript.js check --help
    ```

4. **Prove it.** `make test` shows the specs that print that sentence, and [Test](https://github.com/jterrazz/package-typescript/blob/main/docs/guides/test.md) says where to add yours.

5. **Run the whole check:** `make check`. Green means ready to commit.

## The loop

| Command         | What it does                                                         |
| --------------- | -------------------------------------------------------------------- |
| `make install`  | `npm ci`, once per change of the lockfile                            |
| `make build`    | Builds `dist/`, unless it already is this tree's build               |
| `make lint`     | `typescript check` on this package, from `dist/`                     |
| `make fix`      | `typescript fix`, with `@jterrazz/test`'s fixers first inside it     |
| `make test`     | `typescript test`: the three test projects                           |
| `make mutation` | `typescript mutation`: would a test notice if your lines were wrong? |
| `make check`    | `lint`, `test`, then `mutation`: the check before a commit           |

`make lint` and `make test` first install this package into itself from the current build (`install-self`), so neither judges an older one.

### A step already proved is not run again

- **The build** is keyed by what it reads: every file git lists outside `specs/` and `.github/`, by path and content, the install, and Node's version. The key is in `.artifacts/build.key`. A changed source, a new file, a new install or a touched `dist/` builds again. An edit under `specs/` alone never does. `install-self` follows the same key.
- **Each step of `make check`** keeps its green for [the exact tree it ran on](../reference/quality-checks.md#a-tree-proven-green). On an unchanged tree, a second `make check` costs the build and three lookups. A red is never kept. `--cold` on `check` and `test`, or `MUTATION_ARGS=--cold`, runs a step anyway.

### Mutation, in practice

`make mutation` breaks your changed lines one at a time and runs the tests that reach them. It works in two stages: the module tests first, over `src/` and `lint/`, then the whole suite over what they missed. It never touches your checkout: it works on a copy under `.artifacts/stryker/tmp/`, and leaves its reports in `.artifacts/stryker/`. It fails on [any broken line a test runs and nobody notices](../reference/quality-checks.md#every-mutant-a-test-runs-is-detected).

Run it twice. The first run writes the survivors, and the second measures only what your fix changed.

- **Commit first.** A tree with uncommitted changes measures those alone. A clean one measures the branch since it left the default branch. A verdict narrower than the branch says so in a `warning:` line.
- **`--since <base>`** measures a branch faithfully. **`--mutate`** measures lines you did not change.
- **A moved file costs nothing**, since it is read by its content. Plan one round per moved module that reads or writes files, when the move also changes it.
- **`lint/self/` is left out.** Its audits run on this repository's own rules, which are clean, so a loosened audit would survive by construction.

Both stages reuse [what the last report still proves](../reference/quality-checks.md#what-a-report-keeps), so the first takes seconds, and measures your branch even in a fresh clone. The second starts only when the first leaves something. It then costs its build and [a dry run of the test files concerned](../decisions/030-the-suite-stage-pays-for-what-its-change-reaches-on-every-worker.md). When its record already answers for every mutant, it starts nothing.

### Remote links

`make check-links` runs [lychee](https://lychee.cli.rs) over `README.md`, `docs/` and `skills/`. It needs the network and lychee on your machine, and says so without it. No other check reads the network, so run it by hand.

## Where a change lands

| Change                           | Lands in                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a lint decision                  | one line of a fragment under `lint/consumer/rulebook/`; the catalogue in [Lint presets](../reference/lint-presets.md) is its projection                                                                                                                                                                                                         |
| a lint rule of this package's    | a file under `lint/consumer/rules/<family>/`, assembled by `plugin.ts`, with its row in the catalogue                                                                                                                                                                                                                                           |
| a new pass of `check`            | its declaration in `lint/consumer/checks/`, listed by `lint/index.checker.ts`; a key in `src/commands/check/passes/passes.ts` with the function under `src/commands/check/passes/` that decides whether it applies, and the tool it runs driven from its folder of `src/drivers/`; its `checker` row in `lint/consumer/catalogue/manifest.json` |
| code two declarations share      | `lint/kit/`                                                                                                                                                                                                                                                                                                                                     |
| a refusal a shipped module makes | a `runtime` row of the manifest, and, when thrown, a four-part `refusal()` reading a heading of this manual                                                                                                                                                                                                                                     |
| a law every repository keeps     | a line of the standard, `src/standard/standard.ts` (`kinds/<kind>.ts`, `platforms/<platform>.ts` or `dependencies/<package>.ts` when only a kind, a platform or the users of a package keep it), never of a repository's `studio.config.ts`                                                                                                     |
| a new configuration              | a file under `src/presets/`, and an `imports` entry of the manifest when the command loads it by path                                                                                                                                                                                                                                           |
| a new importable entry           | a `.ts` named by [the entry grammar](../reference/quality-checks.md#the-entry-grammar), in `src/`, or at the root of `lint/` when it exports the kit as `./rules` does; an `exports` subpath, or an `imports` one when only the package reaches it; the specs that load every subpath                                                           |

[Architecture](../concepts/architecture.md) explains these folders, and [Test](https://github.com/jterrazz/package-typescript/blob/main/docs/guides/test.md#who-a-rule-is-for) who a rule is for.

## What a change owes

A change to what a project can use reaches three places: `README.md`, the page that owns the subject, and `skills/studio-typescript/SKILL.md`, which sends an agent to the page and never repeats it. The specs compile every TypeScript example of those pages against the built package, so an example cannot go stale in silence.

Never edit a generated table. `TEST_UPDATE=1 npm test` rewrites the catalogue of [Lint presets](../reference/lint-presets.md), the tables of [Quality checks](../reference/quality-checks.md) and every golden.

## Conventions

- **A relative import carries `.js`:** `import { foo } from './bar.js'`.
- **The types are the API reference.** No other is generated beside them.
- **An error says whose it is.** `refusal()` when a project can cause it, `invariant()` when only the toolchain can ([The command](../concepts/architecture.md#the-command)).
- **No comment by default.** A name carries the meaning, and a comment that stays [states its kind](../reference/lint-presets.md#a-comment-states-its-kind).

## Next

- [Write a spec](write-a-spec.md) proves your change with a document.
- [Architecture](../concepts/architecture.md) follows one check through the folders above.
- [Release](release.md) says what happens after the merge.
