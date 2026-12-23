# Test

Prove your change to the toolchain: which suite to extend, what to run, and which rules only this repository follows.

```bash
npm run build   # into dist/, which every suite reads
npm test        # the module tests and the specs
npm run lint    # this package's own check, on this package
```

A toolchain is proved by running it, so most tests run the built command on a real project on disk.

## Pick the suite your change belongs to

| You changed                               | Add                                                                  | Speed           |
| ----------------------------------------- | -------------------------------------------------------------------- | --------------- |
| A function that computes                  | A `*.test.ts` in the `__tests__/` beside it                          | Milliseconds    |
| A lint rule's visitor                     | A module test on `ruleTester()`                                      | Milliseconds    |
| What a rule says about a tree             | A spec under `specs/lint/`                                           | A second or two |
| What the command prints, or its exit code | A document under `specs/cli/`, as in [Write a spec](write-a-spec.md) | Seconds         |
| A profile's decision                      | A line of the rulebook, then a new golden                            | Seconds         |
| What the package publishes                | A spec that runs the packed tarball                                  | Seconds         |

[Test suites](../reference/test-suites.md) says what each one already proves.

## Regenerating a golden

```bash
TEST_UPDATE=1 npm test
```

It rewrites every expected output, and the generated tables of the manual with them. Read the diff before you commit: it records what the code does, right or wrong. [Write a spec](write-a-spec.md#regenerate-a-golden) names the two traps.

## The rulebook has seven suites

Five read the lint rules directly, two install them in a project. When you change a decision, expect `resolved-config` to ask for a new golden, and `fixpoint` to refuse a rule that fights the formatter. [The table](../reference/test-suites.md#the-seven-suites-of-the-rulebook) says what each claims.

## One project per kind

Each `kind` a project can declare has a small project under `specs/kinds/`, installed and checked as you would do it. [Test suites](../reference/test-suites.md#one-project-per-kind) explains how, and what a new kind owes.

## Who a rule is for

Every rule declares its audience: `consumer`, for any project that uses the package, or `self`, for this repository alone. Only consumer rules ship. A stranger's project should never fail on a discipline that only makes sense here.

That is also why this page stays out of the npm package: it names the self rules. The catalogue in [Lint presets](../reference/lint-presets.md) lists the consumer ones.

### Where each rule declares it

- **A lint decision** says `audience` in its fragment, from the closed pair `AUDIENCES` of `lint/kit/compiler/decision.ts`.
- **Every other rule** is a row of a manifest: `lint/consumer/catalogue/manifest.json`, or `lint/self/catalogue/manifest.json`. It sits on one of three channels: `checker`, a pass of `typescript check`; `runtime`, a refusal a shipped module throws, rejects or exits non-zero with; `meta`, a test about the package itself. No rule is held by types alone. A self row also names its `home`, the path that holds it, and the `names` it goes by.

An error that a shipped module builds has one of two forms:

- **A project can cause it:** `new <Error>(refusal({ found, why, fix, read }))`, whose `read` is a heading of this manual that exists.
- **Only the toolchain can cause it:** `invariant('<what broke>')`, whose message says the bug is the toolchain's.

Both come from `lint/kit/catalogue/lesson.ts`, the one module left out of the audit. `lint/self/corpus/refusals.ts` reads every other shipped module with the TypeScript compiler API. It refuses any other way to build an error, a built-in called bare or a class extending one included, a `read` that is not written in place, and an anchor no page has. A failure prints each finding at its `path:line:column`, under `error-is-a-refusal-or-an-invariant`.

### The runtime rows

Every fragment, pass and refusal that ships is `consumer` today.

| It stops when                                                                       | Form                           |
| ----------------------------------------------------------------------------------- | ------------------------------ |
| The sweep cannot read a tree                                                        | Four parts                     |
| The Knip pass meets a project file its config is merged from, and it does not parse | Four parts                     |
| Fix mode cannot write a wrapper                                                     | Four parts                     |
| `mutation` type-checks a tree that does not compile                                 | Four parts                     |
| The knip merge meets a preset of its own that does not parse                        | Invariant                      |
| Fix mode cannot load its list of fixers                                             | Invariant                      |
| The mutant checker starts with no `tsconfig.json`, or opens no project              | Invariant                      |
| The checker program fails its verdict, meets an unknown pass or cannot read         | One row per exit that is not 0 |

The command exits through its launcher, which hands on the status it returns, so its verdicts are no row.

## The self rules

<!-- GENERATED:self -->

| Id                                   | Channel   | Home                                                | Why it stays self                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------ | --------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pass-selector`                      | `checker` | `specs/cli/__setup__/check-selection.cli.ts`        | runs only the passes a spec asserts on, by handing the command a selection no install makes; no consumer project needs a partial check                                                                                                                                                                                                                                                                                          |
| `decision-invariants`                | `meta`    | `lint/self/corpus/decision-invariants.ts`           | judges this package's own fragments; fragment() is not exported                                                                                                                                                                                                                                                                                                                                                                 |
| `catalogue-projection`               | `meta`    | `lint/self/corpus/chapter-projections.ts`           | renders and holds fresh this repository's own chapter                                                                                                                                                                                                                                                                                                                                                                           |
| `audience-audit`                     | `meta`    | `lint/self/corpus/audience.ts`                      | reads this package's own manifest                                                                                                                                                                                                                                                                                                                                                                                               |
| `tarball-audit`                      | `meta`    | `specs/surface/package/tarball.test.ts`             | reads what this package would publish                                                                                                                                                                                                                                                                                                                                                                                           |
| `builder-call-audit`                 | `meta`    | `specs/surface/package/builder-calls.test.ts`       | reads the text of every module this package would publish, for a fragment() call whose audience is not a literal                                                                                                                                                                                                                                                                                                                |
| `shipped-links`                      | `meta`    | `specs/surface/package/shipped-links.test.ts`       | reads what this package would publish against this checkout                                                                                                                                                                                                                                                                                                                                                                     |
| `documented-examples`                | `meta`    | `specs/surface/package/documented-examples.test.ts` | compiles this repository's own README, chapters and skill against the package it installs                                                                                                                                                                                                                                                                                                                                       |
| `findings-audit`                     | `meta`    | `lint/self/corpus/findings.ts`                      | reads this package's own passes against its own catalogue                                                                                                                                                                                                                                                                                                                                                                       |
| `error-is-a-refusal-or-an-invariant` | `meta`    | `lint/self/corpus/refusals.ts`                      | judges this package's own shipped modules: an error a user can cause is thrown as a four-part refusal reading a heading that exists, and one only the toolchain can cause is `invariant()`                                                                                                                                                                                                                                      |
| `src-layout`                         | `meta`    | `lint/self/corpus/src-layout.ts`                    | judges this package's own src/: every subcommand a user types is its folder of src/commands/ with its `<name>.command.ts`, and every external tool the command's process drives (its process spawned, its binary resolved, its package imported or resolved) is driven from its own folder of src/drivers/ alone; the checker program runs the tools of its passes through lint/kit/checker/tool-run.ts, which src/ never calls |

<!-- /GENERATED:self -->

### Two invariants of a decision

A level is `error` or `off`, and an `off` carries one of five reasons, naming what carries it. An unsafe fixer says what its rewrite changes. `lint/kit/compiler/decision.ts` builds and enforces nothing, so a test does it for every fragment.

It imports every module of `lint/` and `src/` but the tests, and collects the fragments each one exports or builds, whether a profile carries them or not. Each import runs in a process of its own, with the builder wrapped to record what it makes, exits refused, and a bare command line in an empty folder. `FRAGMENT_WALK` names the folders. `lint/kit/testing/` is left out, since it starts a process when imported. A fragment with no id is a finding too. No consumer can reach `fragment()`, which is why the rule stays home.

### Running only some passes

`TYPESCRIPT_CHECK_PASSES` takes a comma-separated list of pass keys. The shipped command knows nothing of it: its `main()` runs every pass unless its caller hands it a selection, and `src/typescript.bin.ts` hands none.

The specs run the command through `specs/cli/__setup__/check-selection.cli.ts`, exported as `SELECTING_BIN` by `specs/cli/__setup__/check-passes.ts`:

- a pass left out does not run, prints nothing and weighs nothing in the verdict, which no other pass notices, since none reads another's output;
- a key that names no pass fails the run and prints the list, in report order;
- a spec about one pass names it, so its golden holds that section alone;
- a spec about the whole output names none: which passes run, the ratchet across them, the drift report, what `fix` leaves for `check`.

The specs prove what a run reports, not which passes it starts. Leaving a pass unstarted only saves time, and no spec fails if it starts again.

### What holds the split

[Four proofs](../reference/test-suites.md#what-keeps-the-home-rules-home) keep a self rule out of the package: the catalogue, the tarball read by content, the builder calls and the links. A shipped page therefore names this one, and the skill, by their GitHub address.

## The self-lint is the strongest test

`npm run lint` is `typescript check` on this repository, so the package is its own first user:

- `oxlint.config.ts` loads the built profiles and the `@jterrazz/test` plugin through the exports map. A broken map fails here, not in your project.
- The Architecture pass holds the repository to [the direction of `lint/`](../concepts/architecture.md#the-judging-layer), and fails a wrong import at its line.

A change that passes `npm test` but not `npm run lint` is not finished.

## Next

- [Write a spec](write-a-spec.md) takes you through your first document.
- [Develop](develop.md) shows the whole loop, up to the check before a commit.
