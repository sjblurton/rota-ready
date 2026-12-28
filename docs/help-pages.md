# Help pages

`/help` is one card per task, then a small Plans card. Each task has its own page at `/help/<task>`: a title, 3 to 6 numbered one-line steps, each with a screenshot, and a Tips box. The task list is `apps/web/src/features/help/utils/help-tasks/help-tasks.ts`, and the slug-to-page map is `pages` in `apps/web/src/features/help/components/help-task-page/help-task-page.tsx`. Each screen a task page covers carries a `HelpLink` (`features/help/components/help-link/help-link.tsx`, which takes the task slug) that opens the page in a new tab, so the Owner keeps what they were doing. The link for a whole tab of the Venue is a `PageHelpLink`, which puts it in the same place on every tab. It shows on a computer only: on a phone the `?` in the header opens the page for the screen shown (`use-phone-header.ts`), so a new tab or screen adds its task there too. A new task page adds its link to its screen.

A page whose readers are on their phones, such as the Staff one, takes its pictures at phone width and passes `takenOn="phone"` to `HelpTaskSteps`, which keeps them phone-sized on a computer. Its overview is one phone screen (`fullPage: false`).

Rules for every help page:

- No page has sign-up steps: not creating the account, confirming the email, or naming the Venue on the screen straight after sign-up. A page covers one task on the screens an Owner already has.
- A Tip must give the Owner something to do. Make a step of anything that is part of the task, and drop a tip that only warns or explains.
- The page opens with one whole-screen picture, `<task>-overview.png`, with every step's number ringed on the screen where the task happens, then the per-step close-ups. The suite takes it once with `expectHelpOverview`; the test draws the rings, never the app. When a step's element only shows after an earlier step, such as a dialog, ring what is visible on the main screen and leave that step's ring off.

A page owns four things, so two page PRs never conflict:

- its component folder, `help-task-page/<task>-page/<task>-page.tsx`, which gives `HelpTaskSteps` its steps and tips
- its `help.<task>` block of keys in `en.json` (steps in `steps`, Tips in `tips`, bold with `**`)
- its screens suite, `apps/web/e2e/help/<task>.screens.ts`, an `expectHelpOverview` for the whole screen, then one `expectHelpScreenshot` per step
- its screenshot folder, `apps/web/e2e/__screens__/help/<task>/<task>-step-<n>.png` and `<task>-overview.png`

CI takes the screenshots and commits the ones that changed to the PR, like the key screens (`docs/testing-and-ci.md`, **Help screens**), so a PR that moves a button updates its help picture. The step text doesn't update itself: when a change alters a screen a help page shows, or adds something a new Owner needs, update that page's steps and screens suite in the same PR, and `apps/web/e2e/getting-started.e2e.ts`.
