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

On Linux, `pnpm in-turn` makes a heavy run wait while another copy of the repo on your computer is running one.

To see coverage too, which is how much of the code the tests ran:

```sh
pnpm in-turn pnpm test:coverage
```

The web app's figure there counts only its unit tests, unlike [CI's](coverage.md).

The tests make their own databases, so your dev data is left alone. [Test databases and ports](test-databases.md) says how.

## A web test that needs a DOM

Web unit tests run in Node, which has no DOM: no page, no elements and no window. A test that needs one, such as a test of a hook (a React function whose name starts with `use`), is named `*.dom.test.ts` or `*.dom.test.tsx`. Vitest runs those files in [jsdom](https://github.com/jsdom/jsdom), a DOM written in JavaScript, and everything else stays in Node.

## An export only a test uses

An export is anything a file marks with `export`, so that other files can use it. CI fails when only a test uses one, or a whole file, because the test then reaches past the code's real entry point, which is what the app itself calls. The check misses what the [index file of `packages/shared`](../../packages/shared/src/index.ts) passes on, and the exports of the scripts you run, such as those in `.github/scripts`. To see the list:

```sh
pnpm knip:production
```

Remove the `export` and test through what the app calls: the exported hook, the service or the route. A type that only our stand-in for an outside service needs is the exception: add its file to the ignore list in [`knip.js`](../../knip.js), which then skips every type in that file.
