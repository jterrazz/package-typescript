# Getting started

Take an empty folder to a green `typescript check`, in five short steps. Every file below is complete as written.

## Before you start

- **Node 24 or later.** Node reads `studio.config.ts` itself and strips its types, which needs no flag from Node 24 on.
- **npm, pnpm or bun.** The examples use npm. Under pnpm, write `pnpm exec typescript` for `npx typescript` and `pnpm install --frozen-lockfile` for `npm ci`. Under bun, write `bunx typescript` and `bun install --frozen-lockfile`.
- **A git repository.** Run `git init` first. The checks read the files git does not ignore, and the `Makefile` of step 4 is asked for only at the root of a repository.

```bash
npm install @jterrazz/typescript @types/node --save-dev
```

The compiler, the linter, the formatter and the other tools arrive with it. Do not install one of them yourself: the project would then hold two versions, and they drift apart. `@types/node` is yours to install because the `node` and `bun` platforms describe Node's own functions. Without it, the type check stops on `Cannot find type definition file for 'node'`.

Your project already has code? Read [Bring it to an existing project](../guides/adopt-on-existing-code.md) after this page.

## 1. Declare what the project is

Say two things: its **kind**, what it is, and its **platform**, what it runs on. Every rule, check and editor file follows from them.

```ts
// studio.config.ts
import { defineConfig } from '@jterrazz/typescript/config';

export default defineConfig({ kind: 'api', platform: 'node' });
```

| Kind      | What it is                   | Its platforms                       | `package.json` holds |
| --------- | ---------------------------- | ----------------------------------- | -------------------- |
| `library` | A package others import      | any                                 | `exports`            |
| `api`     | A service answering requests | `node`, `bun`                       | `"private": true`    |
| `cli`     | A command                    | `node`, `bun`                       | `bin`                |
| `website` | A site or a web application  | `react`, `next`, `astro`, `browser` | `"private": true`    |
| `mobile`  | A mobile application         | `expo`                              | `"private": true`    |

The lists are closed. Your editor refuses `{ kind: 'api', platform: 'react' }` as you type it, and [`check` refuses it too](../reference/quality-checks.md#the-config-one-file-pass). The platform picks [the lint rules](../reference/lint-presets.md#the-profiles) and [the compiler options](../reference/configuration.md#the-tsconfig-presets).

Several packages in one repository, or no code at all? See [other shapes](#when-your-repository-has-another-shape).

## 2. The editor files are derived

An editor looks for its tools' settings under fixed names at the root. So three files stay there, and `typescript fix` writes them from your declaration:

```ts
// oxlint.config.ts
import { oxlintConfig } from '@jterrazz/typescript/oxlint';

export default await oxlintConfig(import.meta.url);
```

```ts
// oxfmt.config.ts
import { oxfmtConfig } from '@jterrazz/typescript/oxfmt';

export default await oxfmtConfig(import.meta.url);
```

```json
{ "extends": "@jterrazz/typescript/tsconfig/node" }
```

The last one is `tsconfig.json`, and it names the preset of your platform. Never edit the three: `check` refuses one that says anything else (`config/editor-file-derived`), because a change made there would be invisible in `studio.config.ts`. Change a lint rule, a format or a compiler option [in the settings file](../reference/configuration.md), beside its reason.

No other tool keeps a file at the root. A `knip.json`, a `tsdown.config.ts` or a `stryker.config.json` is refused (`config/no-tool-config`).

## 3. Wire the CLI into package.json

```json
{
    "type": "module",
    "private": true,
    "scripts": {
        "build": "typescript build",
        "start": "typescript start",
        "dev": "typescript dev",
        "lint": "typescript check",
        "lint:fix": "typescript fix",
        "test": "vitest --run --passWithNoTests"
    }
}
```

- **`"type": "module"`** is there because every file above is an ES module. Without it, Node warns on each one.
- **`"private": true`** marks an application. `npm init` leaves it out and adds a `main`: remove that `main`, or the project is judged as a package npm would publish.
- **A library or a cli** drops `private`, `start` and `dev`. Those two commands run `dist/index.js`, which a cli often does not have: run it as its users do, with `node dist/greet.js`.
- **`build`** compiles [what the manifest publishes](../reference/building.md), so every kind uses the same command. A mobile app is the exception: its `build` is `npx expo export`.
- **`test`** runs your own test runner. The toolchain ships none. For the script above, run `npm install vitest --save-dev`, and drop `--passWithNoTests` once your first test is there.

### With `@jterrazz/test`, or without it

[`@jterrazz/test`](https://www.npmjs.com/package/@jterrazz/test) is an optional sibling with its own test conventions. To use it, list its preset, `presets: [test()]`, in `studio.config.ts`, and [its checks run with the others](../reference/quality-checks.md#a-presets-checks).

Without it, none of its conventions run, and you may keep one `vitest.config.ts` of your own. A second one, such as `vitest.<name>.config.ts` or `vitest.workspace.ts`, is refused [either way](../reference/quality-checks.md#no-config-of-its-own).

## 4. Answer the six gestures in a Makefile

Every repository answers the same six commands: `make install`, `build`, `lint`, `fix`, `test` and `check`. Someone who opens yours for the first time then knows how to install it, prove it and repair it.

```make
.PHONY: install build lint fix test mutation check

install:
	npm ci

build lint:
	npm run $@

test:
	npx typescript test

fix:
	npx typescript fix

mutation:
	npx typescript mutation $(MUTATION_ARGS)

check:
	TYPESCRIPT_GATE=$$$$:$(CURDIR) $(MAKE) lint test mutation
```

- **`typescript test`** runs your `test` script, and skips the work when [this exact tree already passed](../reference/quality-checks.md#a-tree-proven-green).
- **`mutation`** breaks the lines you changed, one at a time, and fails when a test runs a broken line and notices nothing. It is a helper of `check`, not a seventh gesture. [Mutation](../reference/quality-checks.md#mutation) says what it measures.
- **`TYPESCRIPT_GATE`** makes the three steps hold the checkout as [one run](../reference/quality-checks.md#one-gate-per-checkout), so no install replaces a file under a running check.

Three projects add a line:

| Your project                     | Add                                                            | Because                                                 |
| -------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------- |
| A library                        | `lint test: build`                                             | The Publish pass judges `dist/`, and a spec may pack it |
| Any kind whose specs run `dist/` | `test: build`                                                  | Built once before the specs, not once per spec file     |
| One with a fixer of its own      | [This recipe](../reference/quality-checks.md#the-six-gestures) | Both fixers then run from `make fix`                    |

`check` refuses a repository with no `Makefile` (`names/repository-has-makefile`), or with one of the six missing (`names/makefile-answers-every-gesture`).

## 5. Run the gate

```bash
npx typescript fix     # writes the derived files, formats, repairs
npx typescript check   # runs every pass, in parallel
```

Each pass prints its name and its verdict, then a report says how far the project stands from its profile:

```text
 RUN  TypeScript Check

✓ Passed (0.1s)

 RUN  Oxlint Check

✓ Passed (0.6s)
 ...
 DRIFT  Deviations from the profile

  declared                            api on node
  exceptions                          0
  rules off vs profile                none
  suppressions                        0
  .studio/oxlint-suppressions.json    nothing held
  .studio/baseline.json › typescript  nothing held
  tool versions                       in range

 END  Finalizing quality checks

✓ All checks passed
```

A failing pass prints its whole log. A finding of the toolchain itself says four things: what was found, why it matters, how to fix it, and the page to read. [Quality checks](../reference/quality-checks.md) has every pass.

## Where a tool's output goes

Everything a build, a test or a linter leaves behind goes under `.artifacts/<tool>/`: `.artifacts/tsc/`, `.artifacts/vitest/`, `.artifacts/stryker/`. One folder to ignore, and one to delete.

```bash
npx typescript clean   # removes .artifacts/, leaves dist/ alone
```

`dist/` stays beside `src/`, because it is what you publish and not a leftover. `typescript fix` writes the `.gitignore` lines, and [the Gitignore pass](../reference/quality-checks.md#the-gitignore-artefacts-pass) refuses one that names an artefact anywhere else. `.artifacts/dev/` holds the scripts a repository builds for itself. A cache that cannot be moved there is turned off, so nothing hides under `node_modules/.cache/`.

## The shape a consumer keeps

That is the whole contract, and it is meant to stay this small:

- **One devDependency**, `@jterrazz/typescript`, and two everyday commands, `check` and `fix`. A script that calls a tool underneath skips the passes around it.
- **One settings file**, `studio.config.ts`, and three derived files.
- **Two tracked records at most**, under `.studio/`: [the debt the project still carries](../reference/quality-checks.md#the-ratchet), gone when it is paid.
- **Six gestures** in a `Makefile`.

Think twice before you add a compiler option of your own under `typescript.tsconfig`. It usually means the preset lacks something, and the next project will meet the same gap. Change the preset, and everyone gets the answer.

## When your repository has another shape

| Your repository                                                            | Read                                                                            |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| <a id="on-an-existing-project"></a>Already has code                        | [Bring it to an existing project](../guides/adopt-on-existing-code.md)          |
| <a id="in-a-monorepo"></a>Holds several packages                           | [Set up a monorepo](../guides/set-up-a-monorepo.md)                             |
| <a id="a-repository-with-no-code"></a>Holds no code, only YAML or Markdown | [Check a repository with no code](../guides/check-a-repository-with-no-code.md) |

## Next

- <a id="your-editor"></a>[Set up your editor](../guides/set-up-your-editor.md), so it shows the same findings as you type.
- [The ideas](../concepts/ideas.md) explains why one declaration is enough.
- [Configuration](../reference/configuration.md) lists what else the settings file can say.
