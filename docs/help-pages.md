# Help pages

`/help` is one card per task, then a small Plans card. Each task has its own page at `/help/<task>`: a title, 3 to 6 numbered one-line steps, each with a screenshot, and a Tips box. The task list is `apps/web/src/features/help/utils/help-tasks/help-tasks.ts`, and the slug-to-page map is `pages` in `apps/web/src/features/help/components/help-task-page/help-task-page.tsx`. Each screen a task page covers carries a `HelpLink` (`features/help/components/help-link/help-link.tsx`, which takes the task slug) that opens the page in a new tab, so the Owner keeps what they were doing. The link for a whole tab of the Venue is a `PageHelpLink`, which puts it in the same place on every tab. It shows on a computer only: on a phone the `?` in the header opens the page for the screen shown (`use-phone-header.ts`), so a new tab or screen adds its task there too. A new task page adds its link to its screen.

Every Owner page has a phone version and a computer one. The Staff page is the exception, because its readers are on their phones: it has one version, takes its pictures at phone width and passes `takenOn="phone"` to `HelpTaskSteps`, which keeps them phone-sized on a computer. Its overview is one phone screen (`fullPage: false`).

## Phone and computer versions

A page shows what the reader's screen shows: phone steps and pictures on the phone layout, computer ones otherwise. It switches where the app does (`usePhoneLayout`). [Copy last week](../apps/web/src/features/help/components/help-task-page/copy-last-week-page/copy-last-week-page.tsx) is the one to copy.

To write a page's phone version:

- Pass `HelpTaskSteps` a `phone` prop with its own `steps` and `tips`. Put the phone lines under `help.<task>.phone` in `en.json`, and use the computer's key for a line that reads the same on both.
- Write what a phone shows: **Tap** rather than **Click**, and the phone's own controls, such as an arrow or the Department list. Name an icon-only control by its label, with the icon after it.
- Keep the same tasks in the same order as the computer's, with more or fewer steps only when the phone needs them.
- In the page's screens suite, add a second `describe` that opens the Venue with `phoneOptions(browser)` and passes `layout: 'phone'`. The overview is one phone screen (`fullPage: false`). To keep a screen's title in a picture of something far below it, shorten the phone with `resizeWindow` and take the whole screen. A ring on a full-width row stays on the screen, with its number inside the row.
- Add the page to [`help-layouts.e2e.ts`](../apps/web/e2e/help-layouts.e2e.ts).

A change to a screen a help page shows can change either layout: check both sets of steps.

## Rules for every help page

- No page has sign-up steps: not creating the account, confirming the email, or naming the Venue on the screen straight after sign-up. A page covers one task on the screens an Owner already has.
- A Tip must give the Owner something to do. Make a step of anything that is part of the task, and drop a tip that only warns or explains.
- The page opens with one whole-screen picture, `<task>-overview.png`, with every step's number ringed on the screen where the task happens, then the per-step close-ups. The suite takes it once with `expectHelpOverview`; the test draws the rings, never the app. When a step's element only shows after an earlier step, such as a dialog, ring what is visible on the main screen and leave that step's ring off.
- A step's computer picture shows the heading of the part it rings, and is narrow enough to read in the page's column, about 600px. Pass `expectHelpScreenshot` the heading in `alsoShow`, which widens the picture without ringing more.

A page owns four things, so two page PRs never conflict:

- its component folder, `help-task-page/<task>-page/<task>-page.tsx`, which gives `HelpTaskSteps` its steps and tips
- its `help.<task>` block of keys in `en.json` (steps in `steps`, Tips in `tips`, bold with `**`)
- its screens suite, `apps/web/e2e/help/<task>.screens.ts`, an `expectHelpOverview` for the whole screen, then one `expectHelpScreenshot` per step
- its screenshot folder, `apps/web/e2e/__screens__/help/<task>/`: `<task>-step-<n>.png` and `<task>-overview.png`, plus `<task>-phone-step-<n>.png` and `<task>-phone-overview.png`; the Staff page has only the first two

CI takes the screenshots and commits the ones that changed to the PR, like the key screens (`docs/developing/help-screenshots.md`), so a PR that moves a button updates its help picture. The step text doesn't update itself: when a change alters a screen a help page shows, or adds something a new Owner needs, update that page's steps and screens suite in the same PR, and `apps/web/e2e/getting-started.e2e.ts`.
