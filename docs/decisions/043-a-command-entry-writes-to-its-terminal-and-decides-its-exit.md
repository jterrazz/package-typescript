# ADR-043: A command entry writes to its terminal and decides its exit

**Status:** Proposed
**Date:** 2026-12-01

## Context

The owner's port of spwn to TypeScript on Bun builds two programs, the command line and the engine, with `bun build --compile` from `app/cli/` and `app/engine/`. On the trial (spwn's `spike/bun`, `kind: 'cli'`, `platform: 'bun'`) the strict check refused each entry for what an entry is for: `no-console` on the usage line it prints and `unicorn/no-process-exit` on the exit status it hands its caller. On 2026-12-01 he ruled that his packages evolve for it ("Oui, on fait évoluer les paquets"), and that the port loosens nothing locally.

The cli standard already turned `unicorn/no-process-exit` off on `src/*.bin.ts`, and named the same files as knip entries. Two things kept it from the port: the glob reached only `src/`, which a repository whose code sits under its own roots (`app/`, `core/`) does not have, and `no-console` stayed on, so an entry printed through `process.stdout.write` or was given a project-wide exception, which the drift report counts against the whole tree.

## Decision

On a `cli`, a command's entry is the module named `<command>.bin.ts`, the name the entry grammar gives a bin, wherever it sits in the unit. On it alone, `no-console` and `unicorn/no-process-exit` are off, and knip reads it as an entry. Every other module of the unit keeps both rules. The name is the declaration: no setting lists the entries.

## Consequences

- An entry prints and exits with no exception of the project's own, and the drift report keeps counting a project that turns `no-console` off anywhere else.
- A module named `.bin.ts` that is no command entry gets the allowances too; under an entry root of a published package `names/bin-is-published` already refuses one that builds no bin.
- spwn's two programs take the grammar's names (`app/cli/spwn.bin.ts`, `app/engine/engine.bin.ts`), and its knip entries for them go.
