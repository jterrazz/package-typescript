# Bring it to an existing project

Turn the checks on in a project that already has code, without stopping to fix everything first.

Your first `check` will almost surely fail. That is expected: it reads years of code with rules it has never met. You record today's problems, and from then on the count may only go down.

## Do it

1. **Set the project up** with [the five steps](../start/getting-started.md), then run `npx typescript fix` on a committed tree. Read the diff: it formats and repairs in place.

2. **Compare the versions.**

    ```sh
    npx typescript doctor
    ```

    It prints one row per tool. An older tool than expected fails, because it enforces older rules without saying so.

3. **Fix what is quick**, using the table below.

4. **Record the rest.**

    ```sh
    npx typescript baseline
    ```

    It writes the lint, layer and name problems into `.studio/`. Commit that folder. A new problem now fails `check`, and an old one does not. Only those three can be recorded: a type error, an unused export or a secret is fixed now.

5. **Pay it down.** Each time you fix one, `typescript fix` lowers the count. [The ratchet](../reference/quality-checks.md#the-ratchet) explains how.

## What usually fails first

| Finding        | Example                                                      | Where it is explained                                                               |
| -------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Names          | `utils`, `helpers`, `common`, `types.ts`, `auth`, `cfg`      | [The names](../reference/quality-checks.md#the-names-tree-pass)                     |
| Root folders   | `scripts/`, `test/` or `docker/`, not declared with a reason | [A root beside the spine](../reference/quality-checks.md#a-root-beside-the-spine)   |
| Comments       | One that does not say what kind of thing it states           | [A comment states its kind](../reference/lint-presets.md#a-comment-states-its-kind) |
| Unused code    | An export, a file or a dependency nothing uses               | [Knip](../reference/lint-presets.md#unused-code-knip)                               |
| Secrets        | A file carrying what looks like a live credential            | [The Secrets pass](../reference/quality-checks.md#the-secrets-credentials-pass)     |
| The `Makefile` | None at the root, or a gesture missing                       | [The six gestures](../reference/quality-checks.md#the-six-gestures)                 |

A leaked credential is changed first, then removed. Deleting the line leaves it in the git history.

## Next

- [Adopt a stricter release](adopt-a-stricter-release.md) uses the same two commands when a version bump fails.
