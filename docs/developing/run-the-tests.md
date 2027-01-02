# Run the tests

This page is for developers who have changed some code and want to test it. It covers the unit tests, which check a piece of code on its own, and the API tests, which send requests to the server behind the app.

The browser tests are in [Run the journey](run-the-journey.md). To decide where a new test belongs, see [Where a test goes](test-seams.md).

Start with the app [set up](run-it-yourself.md). The API tests also need local Supabase, the database and sign-in service on your computer, so run `pnpm db:start` first.

## Run what you changed

Run only the test files you added or changed. CI, the checks GitHub runs on a pull request (PR), runs the rest.

1. Lint the files you changed, which finds mistakes before a slow test does:

   ```sh
   pnpm lint:changed
   ```

2. Run a test file, giving its path inside its package:

   ```sh
   pnpm --filter @rota-ready/shared exec vitest run src/time/week.test.ts
   ```

For a file in the API or the web app, use `@rota-ready/api` or `@rota-ready/web` instead.

## Run everything

To run the unit and API tests in every package:

```sh
pnpm in-turn pnpm test
```

On Linux, `pnpm in-turn` makes a heavy run wait while another copy of the repo on your computer is running one. While it waits, it says which folder and command hold the queue, and since when.

To give a run a time limit that doesn't count the wait, put `--timeout` before the command. It takes seconds, or minutes as `10m`, and needs the `timeout` command, which Linux has:

```sh
pnpm in-turn --timeout 10m pnpm test
```

To see coverage too, which is how much of the code the tests ran:

```sh
pnpm in-turn pnpm test:coverage
```

The web app's figure there counts only its unit tests, unlike [CI's](coverage.md).

The tests make their own databases, so your dev data is left alone. [Test databases and ports](test-databases.md) says how.
