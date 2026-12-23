# Set up your editor

See the same findings in your editor as in `typescript check`, before you run it.

## Do it

1. **Open the project folder itself.** For a monorepo, open its root. From a folder above, oxlint reads your config as [a nested one](../reference/quality-checks.md#the-derived-files) and lints with its own defaults.

2. **Point lint and format at the project's own tools.** Install an Oxc integration, such as the Oxc extension for VS Code and its forks. It runs `oxlint --lsp` and `oxfmt --lsp`. Give it `node_modules/.bin/oxlint` and `node_modules/.bin/oxfmt`, so the editor and `check` run the same versions. The rules that need types work with nothing more, since oxlint finds `tsrs-lint` in the same folder.

3. **Point types at `tsrs`.** That is the TypeScript 7 compiler `check` uses, and its language server starts with `tsrs --lsp --stdio`. Do not pick "use the workspace version": `node_modules/typescript` is TypeScript 6, kept for [the tools that read its JavaScript API](../concepts/architecture.md#two-typescript-compilers-on-purpose), and it can disagree with `check`.

4. **Turn ESLint and Prettier off** for this project. They would judge it by other rules.

You see it work when a promise with no `await` is underlined as you type.

## If it goes wrong

| You see                                      | It means                                            | Do this                                        |
| -------------------------------------------- | --------------------------------------------------- | ---------------------------------------------- |
| A change to `studio.config.ts` has no effect | The oxlint server watches its own config, not yours | Save `oxlint.config.ts`, or restart the server |
| The editor and `check` disagree on a type    | The editor runs another compiler                    | Repeat step 3. `check` has the last word       |

## Next

- [Lint presets](../reference/lint-presets.md) says why the rule you just met is on.
