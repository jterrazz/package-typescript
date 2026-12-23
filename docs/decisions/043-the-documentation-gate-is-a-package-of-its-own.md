# ADR-043: The documentation gate is a package of its own

**Status:** Proposed
**Date:** 2026-12-23

Would replace [ADR-002](002-the-manual-is-a-gate-of-the-toolchain.md), whose
gate it moves, and amend [ADR-013](013-adopt-the-tool-before-building-the-check.md)
and [ADR-025](025-a-repository-with-no-code-declares-content-and-keeps-the-passes-that-mean-something.md).

## Context

The toolchain judged two unrelated things: TypeScript, and the pages a
repository writes for its readers. The rules of a page grew into a subject of
their own (pictures, schemas, a page's opening and its ending), and each new one
would have been a release of the compiler, the linter and the bundler too. The
maintainer asked for a documentation package, composed as `@jterrazz/test` is.

Six repositories hold no code and need the page rules most. A preset's checks
were skipped there, and a settings file with no install beside it could import
no preset.

## Decision

- `@jterrazz/documentation` owns every rule about a page. It hands them over in
  one preset, `docs()`, through the `checker` contribution any preset has.
- This package loses the Docs (layout) and Markdown (prose) passes, the
  `./docs` export, the `docs-layout` command, the `typescript.markdown` setting
  and the rumdl dependency. No alias is kept.
- A preset may declare `judgesContent`. A repository with no code runs the
  checks of the presets that do, beside the five passes left to it.
- The settings file of a repository with no `package.json` resolves its imports
  beside the running toolchain when Node finds them nowhere else. One `npx`
  naming the two packages is then the whole install.

## Consequences

- A repository that lists no `docs()` has its pages judged by nothing. The major
  number says so, and the migration is one import and one word in a list.
- A page rule ships without a release of the toolchain, and the reverse.
- This repository is judged by the `docs()` of the last published release, as it
  is by `test()`: the first one follows the release that carries this record.
- The fallback resolution stops where a `package.json` starts, so it never hides
  a dependency a project forgot to declare.
