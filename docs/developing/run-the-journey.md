# Run the journey

This page is for developers who want to run the browser tests. The journey is the set of tests in `apps/web/e2e/` that uses the app in a real browser, driven by a tool called Playwright.

You need local Supabase running (`pnpm db:start`). Each `e2e` run has [a database and ports of its own](test-databases.md#the-journeys-database), so it never tests dev servers left running from another branch. `e2e:dev-servers`, [below](#use-your-dev-servers), is the exception.

## Install the browsers

Do this before your first run:

```sh
pnpm --filter @rota-ready/web exec playwright install chromium firefox
```

Most tests use Chromium. `rota-cell-layout.e2e.ts` runs in Firefox as well.

## Run a file

Run only the files you added or changed, because CI runs the rest:

```sh
pnpm in-turn pnpm --filter @rota-ready/web e2e:isolated e2e/roles.e2e.ts
```

`e2e` is another name for `e2e:isolated`.

Keep `pnpm in-turn` in front. [On Linux](run-the-tests.md#run-everything), it makes a second run wait for the first, because two journeys at once slow each other until tests time out. It also refuses a run that names no test file. To run the whole journey on purpose:

```sh
pnpm in-turn --full pnpm --filter @rota-ready/web e2e
```

## Use your dev servers

Your dev servers are the web app and API that `pnpm dev` starts, and your dev database is the local one they use. To test against them on purpose:

```sh
pnpm in-turn pnpm --filter @rota-ready/web e2e:dev-servers e2e/roles.e2e.ts
```

It reuses servers that are already running. The Venues it creates stay in your dev database.

## Run it as CI does

CI runs the journey against production builds, which are the files a deploy would serve.

1. If you have a `.env.production` file, move it aside. `pnpm build` reads it, so the app would call the hosted Supabase and `sign-up-and-venue.e2e.ts` would fail.
2. Build with the pseudo-locale, a made-up language that several of the test files need:

   ```sh
   VITE_PSEUDO_LOCALE=true pnpm build
   ```

3. Run a file against the builds:

   ```sh
   E2E_BUILDS=true pnpm in-turn pnpm --filter @rota-ready/web e2e e2e/roles.e2e.ts
   ```

The run serves whatever was built last, so build again after every change.

CI splits the journey into two parts, called shards. To run the first one:

```sh
E2E_BUILDS=true pnpm in-turn --full pnpm --filter @rota-ready/web e2e --shard=1/2
```

## Save a picture of each step

Set `E2E_SCREENSHOTS` to a folder, as a full path:

```sh
E2E_SCREENSHOTS=/tmp/shots pnpm in-turn pnpm --filter @rota-ready/web e2e:isolated e2e/roles.e2e.ts
```

## Record a GIF

1. In the journey file, call `startGif` from `apps/web/e2e/record-gif.ts` before the steps you want.
2. Make each of those actions with the `press` or `type` it gives you.
3. Call `stop` after them. In a `describe` block, start in `beforeAll` and stop in `afterAll`.
4. Run the file:

   ```sh
   pnpm pr:gif <folder> e2e/<file>.e2e.ts
   ```

It writes `<folder>/<name>.gif`, with a dot where the pointer or tap is, and prints its size and length. A GIF over 1 MB fails the run. Any other run, CI's included, records nothing and runs the steps at full speed.
