# Take pictures of the screens

This page is for developers who have changed how a screen looks. It shows you how to check the pictures CI compares, and how to retake the ones in the README.

Both need local Supabase running (`pnpm db:start`) and [Chromium installed](run-the-journey.md#install-the-browsers).

## Check the key screens

The key screens are pictures of the app, committed in `apps/web/e2e/__screens__/`. CI, the checks GitHub runs on a pull request (PR), takes them again and commits any that changed. [What CI does with them](../testing-and-ci.md#key-screens) has the details.

Each computer draws text a little differently, so use a local run only to compare:

```sh
pnpm in-turn pnpm --filter @rota-ready/web screens key-screens
```

Any difference shows in `apps/web/test-results/`. Leave `key-screens` off to check the help pages' screenshots and the component pictures as well.

- To rewrite a picture on purpose, add `--update-snapshots=changed`. CI rewrites it on the PR if its own drawing differs.
- To add a screen, add a step with `toHaveScreenshot('<screen>.png')` to `apps/web/e2e/key-screens.screens.ts` and push. CI commits the new picture.
- To remove a screen, delete its step and its picture.
- To review a PR's screens, open **Files changed** and look at each picture under `apps/web/e2e/__screens__/`.

## Retake the README screenshots

Do this in the same PR as any change to a screen shown in the README or on the landing page:

```sh
pnpm in-turn pnpm screenshots
```

It fills a database of its own with [the busy Venue](busy-venue.md), takes each screen and saves it to `docs/images/`. It also records a GIF of Draft with AI filling a week. A stand-in answers instead of Claude, so it costs nothing.

The run fails if any image is 200 KB or more.
