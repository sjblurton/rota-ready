# Key screens

This page is for developers whose pull request (PR) changes how the app looks, or who want a new screen watched. It explains how CI takes pictures of the app and commits the changed ones.

A key screen is one that a reviewer should see change. [`key-screens.screens.ts`](../../apps/web/e2e/key-screens.screens.ts) takes a picture of each, on a computer or phone size. The pictures are PNG files in `apps/web/e2e/__screens__/`.

To add or remove a screen, or to compare them on your computer, [take pictures of the screens](take-screen-pictures.md#check-the-key-screens).

## The same every day

The pictures don't depend on the day they are taken:

- the run fills the database with the [busy Venue](busy-venue.md), a made-up pub
- the database seed, the browser and the API all think it is one fixed moment (`FIXED_NOW` in [`playwright.screens.config.ts`](../../apps/web/playwright.screens.config.ts))
- text that changes on each run, such as a Staff Link, is hidden or swapped.

## What CI does

The pictures in the repo are CI's, because each computer draws text a little differently. On a PR that isn't docs only, the **Key screens** job takes them all and rewrites those that differ by more than a small amount. It commits them to your branch as "test(screens): update the key screens CI took".

Look under **Files changed** to see each one before and after. The new commit gets a CI run of its own, which should find nothing to change.

CI never commits to `main` or to a fork's branch. On Dependabot's PRs it commits nothing until you [accept the pictures](dependency-updates.md#when-the-pictures-change).

The same job takes the [help screenshots](help-screenshots.md) and the [component pictures](component-pictures.md), and commits them in the same way.

## The token

CI pushes with `SCREENS_PUSH_TOKEN`, a [token you set up](production-settings.md#github). A push made with GitHub's built-in token starts no new run, so your latest commit would have no checks.

Without the token the job still passes. The pictures aren't committed, and you can download them as `changed-screens` from the CI run.

## When the job fails

- **Changed again on CI's own commit:** a screen looks different from one run to the next. Make it stable. CI doesn't push, which would loop for ever.
- **Couldn't push:** the branch moved on, or the token has expired.
- **A step failed:** download `screens-playwright-report` from the run.
