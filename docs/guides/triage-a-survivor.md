# Triage a survivor

`typescript mutation` broke a line of your code, ran the tests, and nobody noticed. Decide in a few minutes whether a test is missing or the change makes no difference.

Take this verdict: `src/discount.ts:2:9`, `ConditionalExpression`, `false`. The run replaced a condition by `false`, and every test still passed. That is a **survivor**.

## Read what survived

Open `.artifacts/gate/verdict.json` ([its format](../reference/quality-checks.md#the-verdict-file)). Each entry of `mutation.survivors` gives you:

- **`file`, `line`, `column`**: the place, as the terminal prints it.
- **`mutator` and `replacement`**: what was changed, and into what.
- **`report`**: the file that lists the tests covering it (`coveredBy`). It is `.artifacts/stryker/report.json` for the module tests, `.artifacts/stryker/suite-report.json` for the whole suite.
- **`role`**: `domain`, where no survivor is allowed, or `glue`, held to a bar. A glue survivor fails the run only while glue is under its bar. `mutation.glue.survivors` lists them all, failing or not.

Now read the line, imagine the replacement in its place, and open the tests that cover it. You need nothing else, not even the commit that brought the line: you judge the code as it stands.

## A test is missing

This is the common case. Some input makes the changed code behave differently, in a way a caller can see: a value returned or thrown, a file written, a line printed.

Write the test that feeds that input and compares the whole result.

## No input can tell them apart

It happens: a cache that only saves time, a comparison between keys that never tie, a guard the types already make unreachable. The mutant is then **equivalent**.

Before you say so, look at [five shapes that only seem equivalent](../reference/quality-checks.md#writing-what-a-mutant-can-tell-from-the-original). Each can be rewritten so that nothing is left to survive.

Then declare it on the line above, with the mutator's name and the reason no input can tell:

```ts
// Stryker disable next-line ConditionalExpression: the cache only saves the second read, which returns the same value
```

The reason is the proof, and a reviewer reads it like any other suppression. A mutant that does not compile never reaches you: the type checker answers it before any test runs.

## Who may declare

A person declares, and the reviewer accepts or refuses the reason. An agent proposes: its test or its declaration waits on a branch until a reviewer accepts it.

An agent may declare alone only once its precision, measured against a triage done by hand, reaches 0.95: of the mutants it called equivalent, at least 95 % were declared equivalent by hand too ([ADR-029](../decisions/029-a-mutant-is-made-where-it-can-teach-and-judged-by-what-its-code-is.md)). Until that is measured, every agent proposes.

## Check your answer

Run `typescript mutation` again. A survivor you answered is gone from the verdict. A declaration that was wrong is easy to find later: delete it, and the next run names the mutant again.

## Next

- [Mutation](../reference/quality-checks.md#mutation) says which lines are measured, and why some are left out.
