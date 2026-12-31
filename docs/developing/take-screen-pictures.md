# Take pictures of the screens

This page is for developers who have changed how a screen looks. It shows you how to check the pictures CI compares, and how to retake the ones in the README, on the landing page and on shared links.

Both need local Supabase running (`pnpm db:start`) and [Chromium installed](run-the-journey.md#install-the-browsers).

## Check the key screens

The key screens are pictures of the app, committed in `apps/web/e2e/__screens__/`. CI, the checks GitHub runs on a pull request (PR), takes them again and commits any that changed. [What CI does with them](key-screens.md#what-ci-does) has the details.

Each computer draws text a little differently, so use a local run only to compare:

```sh
pnpm in-turn pnpm --filter @rota-ready/web screens key-screens
```

Any difference shows in `apps/web/test-results/`. Leave `key-screens` off to check the help pages' screenshots and the component pictures as well.

- To rewrite a picture on purpose, add `--update-snapshots=changed`. CI rewrites it on the PR if its own drawing differs.
- To add a screen, add a step with `toHaveScreenshot('<screen>.png')` to `apps/web/e2e/key-screens.screens.ts` and push. CI commits the new picture.
- To remove a screen, delete its step and its picture.

## Retake the README, landing page and shared link pictures

Do this in the same PR as any change to the Rota grid or Draft with AI:

```sh
pnpm in-turn pnpm screenshots
```

It fills a database of its own with [the busy Venue](busy-venue.md) and saves to `docs/images/`:

- `draft-with-ai.gif`, the README's recording of a Week filling up on a phone. A stand-in answers instead of Claude, so it costs nothing.
- `rota-grid.webp`, shown on the landing page.
- `social-preview.png`, the picture for links to the app and to the repo: a Week on a computer with the same Week on a phone in front. The app's build serves this file. GitHub keeps its own copy: upload a new one under **Settings**, **General**, **Social preview**.

The run fails if the GIF or the WebP is 200 KB or more, or the PNG is 300 KB or more.
