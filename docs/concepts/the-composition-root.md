# The composition root

Build a hexagonal application in one place, so that a test can replace its database with one line.

Say your worker needs a database. If the worker imports it, every test of the worker needs that database too. If the worker receives it as a constructor argument, someone else has to choose which one. That someone is `src/composition/`.

There, and only there, the implementations of `infrastructure/` meet the use cases and ports of `application/`. Every other layer receives what it needs and never learns which implementation it got. A project held to [the hexagonal map](../reference/quality-checks.md#the-hexagonal-map) keeps this rule by a check, not by discipline.

## One function builds the app

`src/composition/compose.ts` exports `compose(config, overrides?)`. It calls the constructors in dependency order (the constructors are the factories, and no container library stands between them) and returns the graph: an object typed member by member, plus `[Symbol.asyncDispose]`.

Composing builds; it starts nothing. No constructor opens a port, schedules a job or dials a socket: the entry starts what the app runs (the server, the worker) once the graph is whole. `[Symbol.asyncDispose]` stops what `compose` built, in order: what drives the app (the worker, the server) before what it reads (the database), so no job or request meets a stopped dependency.

```ts
// src/composition/compose.ts
type Stoppable = { stop: () => Promise<void> };

declare function newDatabase(url: string): Stoppable;
declare function newWorker(database: Stoppable): Stoppable;

export type Ports = { database: Stoppable; worker: Stoppable };

export function compose(config: { databaseUrl: string }, overrides: Partial<Ports> = {}) {
    const database = overrides.database ?? newDatabase(config.databaseUrl);
    const worker = overrides.worker ?? newWorker(database);
    const built = [worker, database].filter((port) => !Object.values(overrides).includes(port));

    return {
        database,
        worker,
        async [Symbol.asyncDispose]() {
            for (const port of built) {
                await port.stop();
            }
        },
    };
}
```

The two `declare`d functions stand for the constructors of `infrastructure/`, which only this module imports.

When it grows past one file, it splits by layer (`platform.ts`, `outbound.ts`, `application.ts`, `inbound.ts`), each a function returning a typed slice that the next one takes.

## Only the entry and the tests may call it

The app's entry and the spec runners are the only modules of the app that import `composition/`; a module's own test under `__tests__/` may too, as it may build a fake adapter, since it stands outside the app like a spec.

**A process** builds the app with `await using app = compose()`, starts it, and leaving that scope runs the ordered stop.

**A spec runner** builds it with what the spec stands on, `compose(testConfig, { agents, database })`, hands the specification the part it drives ([`@jterrazz/test` § API specs](https://github.com/jterrazz/package-test/blob/main/docs/guides/api-specs.md#the-constructor)), and disposes the app in its `afterAll`, before the specification's `cleanup`: no runner leaves the graph's connections open behind it.

A UI app has no process to enter: its entry is the module its framework renders first, an Expo app's root layout `app/_layout.tsx` for one. That module composes the app once and hands the graph down through one provider at the top of the tree; a hook or a component reads what it needs from that provider, never from `composition/`. Which module is the entry follows the platform `studio.config.ts` declares; the list is [the hexagonal map](../reference/quality-checks.md#the-hexagonal-map)'s.

### A UI app

Three things differ from a process, each met on a real mobile app:

- **No overrides.** Its specs drive the installed build on a device, never an in-process runner, so nothing hands a double in: `compose(configuration = expoConfiguration())` takes the configuration alone, and `Partial<Ports>` is a process app's.
- **A start, never a stop.** Composing starts nothing, as for a process; what the graph must start once it is whole (translations, analytics) is `app.start()`, which the entry calls after composing. An app is never stopped, so the graph carries no `[Symbol.asyncDispose]`.
- **State the screen reacts to is a port.** A store the UI subscribes to is read through a `StatePort<State>` the application declares (`getState()` and `subscribe(listener)`, which a zustand store satisfies as it is), and a hook renders it through `useSyncExternalStore`, so a screen depends on the port, never on the store's library.

The entry, `app/_layout.tsx`, composes once, starts, and hands the graph down:

```text
const app = compose();
app.start();

export default function RootLayout() {
    return (
        <DependenciesProvider value={app}>
            <Stack />
        </DependenciesProvider>
    );
}
```

## A wrong double does not compile

An override is a typed member of `Partial<Ports>`: a runner names the port it replaces and hands a value of that port's type. There is no string token to misspell and no cast to lie with: a wrong double fails the type check, where a container's lookup would have failed at run time, or not at all. An override is the caller's to stop: the ordered stop closes what the app opened, never a port handed in.

## Two checks keep the root a root

The Architecture pass refuses an import that breaks either one:

- `hexagonal-composition-wires-infrastructure`: no layer but `composition/` imports `infrastructure/` (an adapter importing its own layer aside, the specs and the module tests aside: they stand outside the app and may build an adapter of their own).
- `hexagonal-composition-is-the-root`: nothing imports `composition/` but the app's entry, a `specs/**/*.specification.ts` runner and a module test. A module that reached it would depend on the whole graph, and a cycle through the root would be one import away.

Every boundary of the map spares a module test, a file under `__tests__/` at any depth: what proves a boundary is the module's own import, never its test's ([ADR-042](../decisions/042-the-layer-map-is-judged-per-unit-spares-module-tests-and-shares-through-the-kit.md)).

## Next

- [The hexagonal map](../reference/quality-checks.md#the-hexagonal-map) lists every boundary, and which module is the entry on each platform.
- [Configuration](../reference/configuration.md#the-typescript-section) shows where a project declares the map.
