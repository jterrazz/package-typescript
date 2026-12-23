# Install an unreleased build

Try a release on a real project before anyone publishes it. The project installs the package from a file, runs its own `make check`, and returns to npm once the release is out.

This is how a release is proved: the package's own tests cannot know what your project does with it. The recipe is the same for npm, pnpm and bun. To take a published version, read [Adopt a stricter release](adopt-a-stricter-release.md).

## The recipe

### 1. Pack the packages

Pack each one from a commit whose checks passed, into the project's own `.artifacts/packages/`, which git ignores. A tarball holds exactly what npm would deliver, so the project resolves one copy of vitest's types, never two. It also works wherever the checkouts sit, with no `.npmrc` and no `install-links`, which packed every `file:` dependency of the project and kept a stale copy.

```bash
# from the project's root; PACKAGES is the folder holding the package checkouts, each on a commit that passed its gate
PACKAGES=/path/to/repositories
mkdir -p .artifacts/packages
for package in package-typescript package-test; do
  (cd "$PACKAGES/$package" && npm pack --ignore-scripts --silent --pack-destination "$OLDPWD/.artifacts/packages")
done
```

`--ignore-scripts` keeps a `prepare` script, where a package has one, from rebuilding `dist/` while the tarball is read: the build is the checkout's, as gated.

### 2. Name the tarballs

Whatever the package manager, with the versions you packed:

```bash
npm pkg set \
  "devDependencies.@jterrazz/typescript=file:.artifacts/packages/jterrazz-typescript-13.0.0.tgz" \
  "devDependencies.@jterrazz/test=file:.artifacts/packages/jterrazz-test-19.0.1.tgz"
```

A workspace member names the same tarballs relative to itself (`file:../../.artifacts/packages/...`).

### 3. Refresh the lockfile

**npm.** Drop every lockfile entry under `node_modules/@jterrazz/`, the nested trees of the previous toolchain included, whose transitive entries (`get-tsconfig`, oxlint's bindings) would otherwise stay resolved to the old versions. Write the lockfile back with its own indent, so the diff holds the install and not a re-indentation of 15 000 lines:

```bash
node -e "
const fs = require('fs');
const file = 'package-lock.json';
const text = fs.readFileSync(file, 'utf8');
const lock = JSON.parse(text);
for (const key of Object.keys(lock.packages)) if (key.includes('node_modules/@jterrazz/')) delete lock.packages[key];
const indent = /^( +|\t)\"/m.exec(text)?.[1] ?? 2;
fs.writeFileSync(file, JSON.stringify(lock, null, indent) + '\n');
"
npm install
```

**bun.** The lockfile is not plain JSON: delete it when it carries an older toolchain, and `bun install` writes it again. bun also caches a `file:` tarball by its path, so a tarball packed again under the same name is not extracted again: clear the cache first (`bun pm cache rm`).

**pnpm.** Never delete the lockfile: a non-frozen `pnpm install` re-resolves every unrelated range (500 lines on one project), so the lockfile is updated in its two `@jterrazz/*` entries alone (the tarball paths, and the `integrity` each tarball's `npm pack --json` prints), and `pnpm install --frozen-lockfile` then proves the file is whole.

### 4. Let `make` see a new tarball

A `file:` package packed again under the same name changes no line of the lockfile, so the Makefile's install stamp must depend on `.artifacts/packages/*.tgz` beside the manifest and the lockfile (`node_modules/.install: package.json package-lock.json $(wildcard .artifacts/packages/*.tgz)`), or a gate runs for hours against yesterday's build; `make -B install` forces it once.

## A runtime dependency's tarball

The recipe names devDependencies, which no consumer of the project reads. A project gated against an unreleased build of a package it depends on at runtime (an entry of `dependencies`, a design kit or a client) takes the tarball another way.

`npm install <tgz>` rewrites that entry to a `file:` path. On a package, the Publish (packaging) pass refuses it, publint reading a dependency no registry can resolve ([Quality checks](../reference/quality-checks.md#the-publish-packaging-pass)), and a tarball packed from that manifest ships the path to every consumer, where it names nothing.

So the manifest and the lockfile stay as committed, and the tarball is laid into `node_modules/` alone, after the project's own install:

```bash
git checkout -- package.json package-lock.json
make install
npm install --no-save .artifacts/packages/<name>-<version>.tgz
touch node_modules/.install
```

`--no-save` writes neither file, so the diff the gate judges is the project's own. Any later `npm ci` lays the registry version back, and the Makefile's install stamp runs one for a tarball under `.artifacts/packages/` newer than it: the last line keeps `make check` from undoing the install, and a new tarball is taken by the last two lines again.

## The peer range stays on npm

`@jterrazz/test` peers on `@jterrazz/typescript`, and its manifest keeps that peer at the registry range (`^12.0.0 || ^13.0.0`) for the whole development: only its devDependency is a `file:`. A peer written as `file:../package-typescript` warned in every consumer.

## Taking a new build

A change to a package reaches a project in three steps: rebuild and gate the package, pack it again, then repeat the recipe and run the project's `make check`. Never install while a gate runs in the same checkout: `npm ci` empties `node_modules` under the running check, which then fails on modules it can no longer find, and a peer's install deleting `node_modules/@jterrazz/typescript/rules` in the middle of a mutation run fails it the same way. A package is gated once, from its own detached worktree, and the project takes the tarball of that run. `@jterrazz/test` is packed from a clean `HEAD` too: its link to the toolchain's tarball is committed on its branch as a `build(toolchain)` commit of its own, and reverted to the range at the release, as every consumer's is.

## Which project goes first

A project installs a package only once every package it runs is on the same release. `@jterrazz/typescript` comes first and `@jterrazz/test`, which peers on it, second. After them, a package another project loads in its own gates (a published audit its specs run, a design kit its app bundles) moves to the release before that project does, and widens its peer range to the new major: a project whose specs run a package still written against the last major fails on that package, not on its own code.

## Back onto the registry

When the release is published, every project returns to the range: the two devDependencies to `^<major>.0.0`, the `.artifacts/packages/` tarballs out, then a fresh install that writes the registry into the lockfile again.

## Next

- [Adopt a stricter release](adopt-a-stricter-release.md) runs `doctor` and `baseline` on the build you just installed.
- [Release](release.md) publishes it.
