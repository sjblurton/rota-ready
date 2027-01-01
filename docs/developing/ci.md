# What CI does with a pull request

This page is for developers whose pull request (PR) is being checked, or who are changing the checks. It tells you what each job does, where to look when one fails and how the docs site is published.

CI, continuous integration, is the set of checks GitHub runs for you. This page covers the ones in [`ci.yml`](../../.github/workflows/ci.yml), which run on each push to a PR and to `main`. A new push to a PR cancels its earlier run. A run on `main` that has started is never cancelled, as it may be changing the live database. One still waiting is replaced by a newer one.

## The jobs

| Job | What it does |
| --- | --- |
| Look for a docs-only change | Decides which jobs to skip |
| Formatting | Checks formatting. On a PR, also links, the length of pages and the description, and that [the docs site](#the-docs-site) builds |
| Lint, typecheck, build | Lints, type-checks and builds the code, and tests the repo's scripts and hooks. On a PR, also checks that new migrations, the files that change the database's tables, are safe |
| Unit and API tests | Runs them, and checks the migrations match `schema.prisma`. On a PR, [fails a slow test file](ci-report.md#slowest-tests) you changed |
| Base branch's API tests against new migrations | On a PR with new migrations, checks the API on `main` still works with them |
| Base branch's web app against this PR's shared types | Checks the web app on `main` still type-checks against your `packages/shared` |
| Playwright journey | Uses the app in a browser, in two parts called shards |
| Repeat the journey files this PR adds or changes | [Catches unreliable tests](#repeated-journey-files) |
| Key screens | [Takes pictures of the app](key-screens.md) and commits the changed ones |
| Lint, typecheck, test, build, e2e | Passes only if the jobs above did |
| Merge the journey shards' reports | Joins the shards' results |
| Post the CI report | Puts [the CI report](ci-report.md) on the PR |
| Migrate and deploy to production, Production deploy ran | On `main` only. See [what a merge does](production.md#what-a-merge-does) |

If you edit the deploy job, keep its check of `needs.checks.result`. GitHub's usual `success()` is false when any earlier job was skipped, as some are on `main`.

## A docs-only change

A change is docs only when every file in it is Markdown, or is under `docs/` or `.claude/` and isn't JavaScript or TypeScript. Two pictures the web app is built with don't count: `social-preview.png` and `rota-grid.webp` in `docs/images/`. For a docs-only change, CI skips lint, typecheck, build and every test. The app [isn't deployed](production.md#what-a-merge-does) either.

## The docs site

[VitePress](https://vitepress.dev) turns the how-it's-built pages, the developer pages, the decisions and the README into a site. The README is its front page, and a link to any other file goes to GitHub. A new page in one of those folders joins the menu by itself.

A second workflow, [`docs-site.yml`](../../.github/workflows/docs-site.yml), publishes it to [GitHub Pages](https://sjblurton.github.io/rota-ready/) after a merge to `main` that changes a page. The app's deploy doesn't wait for it, so a failed site build holds nothing up.

## When the journey fails

Each shard has its own Supabase and runs the app as built for production. One difference: CI's build includes the pseudo-locale, a made-up language that shows up untranslated text.

A failed journey test is retried once. A pass on the retry still fails the run.

A run on a pull request also keeps one `journey-screenshots` download, merged from the shards, with a picture of every journey step. Runs on `main` keep none.

To find out why, download `playwright-report` from the run's summary page. If a page said **Something went wrong**, search the shard's log for `[WebServer] {"level":50`, which has the API's error. Some tests cause errors on purpose, so expect a few.

## Repeated journey files

A test that fails only now and then can pass a single run. So on a PR, CI runs each journey file (`*.e2e.ts`) you add or change several times, with no retries. One failure fails the PR, so you don't need to repeat them yourself.

The job shares 40 file runs between the files, at most 10 each. So 4 files run 10 times each, 8 run 5 times and 20 run twice. With more than 20 files nothing is repeated, and CI warns you. The job stops after 40 minutes. When it fails, download `repeat-test-results`.

A change to a helper such as `journey-page.ts` or `seed.ts` repeats nothing. Run the files that use it with `--repeat-each` yourself.

Some files can't run beside copies of themselves, because they use something every Venue can see, or a fixed email or name. Add such a file to `FILES_RUN_ON_THEIR_OWN` in [the script](../../.github/scripts/repeated-journey-files.mjs), as `operator.e2e.ts` is. In other files, make emails and names with `randomUUID()`.
