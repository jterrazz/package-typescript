# The ideas

Four ideas carry the whole toolchain. Each one removes a choice that every project would otherwise make alone, and make differently.

Follow one project through them: `orders`, a small service on Node.

## You say what it is, not how to check it

`orders` holds one line of settings: `{ kind: 'api', platform: 'node' }`. The kind is what the project is. The platform is what it runs on.

From `node`, the toolchain picks the lint rules, the compiler options and the folders a Node project may hold. From `api`, it knows that nobody installs this project from npm, so it asks for `"private": true` and never judges a package. You wrote two words and configured no tool.

Had you written the rules yourself, they would describe last year's project. A declaration stays true for as long as the project is an api on Node.

A repository with several packages has no kind of its own. npm's `workspaces` already say what it holds, and [each member declares itself](../guides/set-up-a-monorepo.md).

## Everything you can change is in one file

One day `orders` needs a `scripts/` folder. You declare it in `studio.config.ts`, with its reason:

```ts
// studio.config.ts
import { defineConfig } from '@jterrazz/typescript/config';

export default defineConfig({
    kind: 'api',
    platform: 'node',
    typescript: { roots: { scripts: 'the release scripts the CI workflow runs' } },
});
```

The reason is there for whoever reads the exception in a year and wonders whether it can go.

The files your editor reads at the root, `oxlint.config.ts`, `oxfmt.config.ts` and `tsconfig.json`, are written from this one. The other tools keep no file at all. So there is a single place to look, and [Configuration](../reference/configuration.md) lists what it can hold. A sibling package, such as `@jterrazz/test`, adds its own rules there as a **preset**.

## Two commands are enough for a day

- **`typescript check`** runs every check at once and fails on any finding. It has no warnings: a warning nobody has to act on is soon a warning nobody reads.
- **`typescript fix`** repairs what a machine can repair, then lays the files out.

A finding is written for the person who has to act on it. It says what was found, why it matters, how to fix it, and which page explains it.

## An old problem may stay, a new one may not

A stricter release arrives, and `orders` suddenly has forty findings. Fixing them all before upgrading would mean never upgrading.

`typescript baseline` records the forty. From then on, forty-one fails, and thirty-nine becomes the new limit as soon as `typescript fix` lowers it. The project moves forward on the day of the release, and [the count can only go down](../guides/adopt-a-stricter-release.md#the-two-gestures).

## Where it stops

The toolchain judges code and the shape of a repository. It does not run your tests for you with a runner of its own, and it does not judge your pages: [`@jterrazz/documentation`](https://github.com/jterrazz/package-documentation) does.

## Next

- [Getting started](../start/getting-started.md) puts the four ideas in a project of yours.
- [Architecture](architecture.md) shows how the package does it inside.
- [Glossary](../reference/glossary.md#declaration-profiles-and-presets) tells kind, platform, profile and preset apart.
