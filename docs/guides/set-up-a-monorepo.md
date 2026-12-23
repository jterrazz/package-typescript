# Set up a monorepo

Keep several packages in one repository, each checked for what it is, with one command at the root.

A repository is a monorepo when its root `package.json` lists `workspaces`. npm already knows that, so you never declare it again. Under pnpm, the list is `packages` in `pnpm-workspace.yaml`.

## Do it

1. **Make the root a container.** Its `package.json` says `"private": true` and lists the members. It has no kind and no platform, because it is not a project.

2. **Declare each member** beside its own `package.json`:

    ```ts
    // packages/greeting/studio.config.ts
    import { defineConfig } from '@jterrazz/typescript/config';

    export default defineConfig({ kind: 'library', platform: 'node' });
    ```

3. **Give the root a settings file only if it has something to say**: folders of its own, files to ignore, overrides, knip entries, presets. With none of those, keep no file.

    ```ts
    // studio.config.ts, at the root
    import { defineConfig } from '@jterrazz/typescript/config';

    export default defineConfig({
        typescript: { roots: { scripts: 'the release scripts the CI workflow runs' } },
    });
    ```

4. **Run it once, at the root:** `npx typescript fix`, then `npx typescript check`. Some passes run [once per member, others once for the whole tree](../reference/quality-checks.md#in-a-monorepo).

## What sits where

```text
package.json       # private, workspaces
studio.config.ts   # optional, no kind
oxlint.config.ts   # derived
oxfmt.config.ts    # derived
Makefile           # the six gestures
.studio/           # the recorded debt

packages/greeting/
  package.json
  studio.config.ts # kind and platform
  tsconfig.json    # derived
  src/
```

The root keeps no `tsconfig.json`, since each member has its own. A member keeps no `oxlint.config.ts`, `oxfmt.config.ts` or `Makefile`: the root's reach the whole tree, and a second one would replace them for that folder alone.

## If it goes wrong

| You see                                 | It means                                          | Do this                                                                        |
| --------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------ |
| `config/kind-matches-manifest`          | The root declares a kind, or npm would publish it | Remove its `kind`, and set `"private": true`                                   |
| `config/project-declared`               | A member declares no kind                         | Write its `studio.config.ts`, as in step 2                                     |
| Knip reports a file you use in a member | Its paths are read from the root                  | Write them [with the member's folder](../reference/lint-presets.md#workspaces) |

## Next

- [Configuration](../reference/configuration.md#a-monorepo) covers the tests that belong to no member, at `specs/`.
