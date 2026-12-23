# Check a repository with no code

Articles, YAML, an infrastructure, or an application in another language: get the checks that still make sense there, with nothing to install.

## Do it

1. **Declare it**, and keep no `package.json`:

    ```ts
    // studio.config.ts
    export default { kind: 'content' };
    ```

    It is a plain object, so Node can read it without the package.

2. **Run it**, by hand, from `make lint` or from a workflow:

    ```sh
    npx --yes --package=@jterrazz/typescript -- typescript check
    ```

    You see up to five passes, then `✓ All checks passed`.

## What is checked

The declaration itself, the `.artifacts/` line of your `.gitignore`, the comments, the names you declare with the empty folders, and the secrets. No compiler, linter, formatter or unused code pass runs, because each would judge files it does not understand. [The full table](../reference/quality-checks.md#a-repository-with-no-code) gives the reason for each.

Want the pages checked too? [`@jterrazz/documentation`](https://github.com/jterrazz/package-documentation) adds a preset that also judges a repository with no code.

## Next

- [Quality checks](../reference/quality-checks.md#the-secrets-credentials-pass) explains what counts as a secret.
