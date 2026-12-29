# @jterrazz/typescript

One development dependency that builds, type-checks, lints and formats a
TypeScript project, and finds the mistakes your tests let through. You describe
the project in one line. Every tool is then configured for you.

## Why it exists

You forget one `await`:

```ts
import { appendFile } from 'node:fs/promises';

async function saveOrder(order: string): Promise<void> {
    await appendFile('orders.log', order);
}

saveOrder('two coffees');
process.stdout.write('order saved\n');
```

TypeScript accepts it. The program prints `order saved` before the order is on
disk. The day the disk is full, the customer reads the same words, and nothing
was saved.

A linter can catch this, once you have chosen it, enabled the right rule and
given it the types. Then come the formatter, the bundler and the unused code
finder, each with its own configuration. Copy that setup into ten projects, and
within a year you have ten different setups. This package keeps one, and a
version bump brings each improvement to every project.

## How it works

You say what the project is. The package picks the rules, writes the files your
editor needs, and runs the tools together.

```text
studio.config.ts
"an api, on Node"
        │
        ▼
 typescript fix ──▶ writes the editor
        │           files, repairs what
        │           a machine can
        ▼
 typescript check ▶ types, lint, format,
                    unused code, layers,
                    names, secrets
```

- **The tools are fast and known.** [tsrs](https://github.com/oxc-project/tsrs)
  checks types, [Oxlint and Oxfmt](https://oxc.rs) lint and format,
  [Knip](https://knip.dev) checks unused code and dependencies, including
  [plugins and workspace settings](docs/reference/lint-presets.md#unused-code-knip), and
  [tsdown](https://tsdown.dev) builds.
- **Every lint rule is decided.** It is an error, or it is off for a recorded
  reason. Nothing is a warning, because nobody reads the hundredth one.
- **An old project can start today.** `typescript baseline` records the problems
  you already have, and the count may only go down.

## Try it

You need Node 24 or later, and a `package.json` that says `"type": "module"`.

```sh
npm install --save-dev @jterrazz/typescript @types/node
```

```ts
// studio.config.ts
import { defineConfig } from '@jterrazz/typescript/config';

export default defineConfig({ kind: 'api', platform: 'node' });
```

```sh
npx typescript fix
npx typescript check
```

With the code above in `src/index.ts`, the check stops on the forgotten `await`:

```text
 RUN  Oxlint Check

  x typescript(no-floating-promises):
    Promises must be awaited, add void
    operator to ignore.
   ,-[src/index.ts:7:1]
 7 | saveOrder('two coffees');

✗ Failed with exit code 1 (0.6s)
```

The message is shortened here to fit a phone. Write `await saveOrder('two coffees');`
and run it again. The last line becomes:

```text
✓ All checks passed
```

In a git repository, `check` also asks for a `Makefile`, so that every project
answers the same commands. [Getting started](docs/start/getting-started.md) gives
you one to copy.

## Find your way

| You want to                        | Read                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------ |
| Set up a new project, step by step | [Getting started](docs/start/getting-started.md)                         |
| Add it to a project that has code  | [Bring it to an existing project](docs/guides/adopt-on-existing-code.md) |
| Understand the ideas behind it     | [The ideas](docs/concepts/ideas.md)                                      |
| Know why a check failed            | [Quality checks](docs/reference/quality-checks.md)                       |
| Limit Oxlint and Oxfmt threads     | [Thread limits](docs/reference/quality-checks.md#editor-tool-threads)    |
| Change a setting                   | [Configuration](docs/reference/configuration.md)                         |
| Know why a lint rule is on or off  | [Lint presets](docs/reference/lint-presets.md)                           |
| Change this package                | [Develop](docs/guides/develop.md)                                        |
| See every page                     | [The map](docs/README.md)                                                |

The pages ship with the package, so you can also read them offline in
`node_modules/@jterrazz/typescript/docs/`. The checks on a repository's own pages
come from a sibling, [`@jterrazz/documentation`](https://github.com/jterrazz/package-documentation).

## License

MIT © [Jean-Baptiste Terrazzoni](https://github.com/jterrazz)
