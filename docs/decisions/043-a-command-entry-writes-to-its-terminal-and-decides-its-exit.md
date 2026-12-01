# ADR-043: A command entry writes to its terminal and decides its exit

**Status:** Proposed
**Date:** 2026-12-01

## Context

The owner's port of spwn to TypeScript on Bun builds two programs, the command line and the engine, with `bun build --compile` from `app/cli/` and `app/engine/`. On the trial (spwn's `spike/bun`, `kind: 'cli'`, `platform: 'bun'`) the strict check refused each entry for what an entry is for: `no-console` on the usage line it prints and `unicorn/no-process-exit` on the exit status it hands its caller. On 2026-12-01 he ruled that his packages evolve for it ("Oui, on fait évoluer les paquets"), and that nothing is loosened.

The cli standard turns `unicorn/no-process-exit` off on `src/*.bin.ts` and names the same files as knip entries. That reaches no entry outside the top of `src/`, and leaves `no-console` on, so an entry printed through `process.stdout.write` or took a project-wide exception.

A first form widened the standard's glob to `**/*.bin.ts` and turned both rules off on it. An independent read refused it: renaming any module `x.bin.ts` switched two rules off on it and hid it from knip, `names/bin-is-published` judges only a package that publishes entries, so a private cli had no check at all, and every existing cli changed without asking.

## Decision

A cli declares the entry of each command it builds in `typescript.commands`, its path from the unit mapped to what the command is. On a declared entry, and on it alone, `no-console` and `unicorn/no-process-exit` are off, and knip reads it as an entry.

The declaration makes the entry; the name is held to it. `names/command-is-an-entry` refuses a declared command the unit does not hold, one not named `<command>.bin.ts` (the name [the entry grammar](../reference/quality-checks.md#the-entry-grammar) gives a bin), one any module imports, and a declaration by a unit that is no `cli`.

The cli standard is unchanged: `src/*.bin.ts` keeps what it had, and a cli that declares no command is judged as before.

## Consequences

- A rename switches nothing off. A module named `.bin.ts` and declared nowhere keeps every rule, and one declared while another module imports it is refused, so no code a second module runs is judged as an entry.
- An entry prints and exits with no `typescript.oxlint` exception of the project's own.
- A declared command under `src/` is no stray bin: `names/bin-is-published` passes it, since the unit builds it by a compiler the manifest does not name.
- spwn's two programs are named `app/cli/spwn.bin.ts` and `app/engine/engine.bin.ts` and declared; its own knip entries for them go.
