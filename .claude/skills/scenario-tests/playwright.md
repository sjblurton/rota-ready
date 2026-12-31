# Playwright tests

Read `SKILL.md` first: its rules apply here, except where this file says otherwise.

## Scenarios

Copy `apps/web/e2e/someone-else-saved-first.e2e.ts`. Where this section differs from `SKILL.md`, this section wins: tests in a `when` share a page and run in order, a test does an action, and setup may repeat.

- **Order in the file:** imports, short setup (shared variables, `beforeAll`, `afterEach`, `afterAll`), then tests almost at once. Helpers go at the bottom.
- **Each `when` is a `test.describe.serial`.** Its `beforeAll` gets it ready on its own data. What no test changes, such as the login, is set up once for the file, and a `when` makes its own only for what it changes.
- **A few tests in a `when`, in order.** More than four is fine when they follow one task; a second task gets its own `when`. One action in each test, such as one press or one short form, written in the test, then its check. A second, separate outcome of that action gets its own test, which only checks. A comma or an "and" in a test's name is a sign it is two tests, not a ban: "More and Staff Link share one row" is one outcome. The `when` and the test's name together say what broke. Four steps (lines that find something and act on it) is already big: question a test with more.
- **`when`s are flat and independent.** None sits inside another or relies on another, so each passes alone.
- **Repetition is fine.** Write out what only finds or presses something. A helper is for real work, such as setup or holding back a request.

```ts
test.describe.serial('when someone else changes the Shift before the Owner saves', () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift();
    await changeShift(owner, { venueId, shift: opened.shift, changes: { notes: 'Theirs' } });
  });

  test('Save says what they changed', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Notes: Theirs (was no notes)');
  });

  test('OK shows their version', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(opened.cell).toHaveText('12:00–16:00Theirs');
  });
});
```

**An old test moves to this style when a PR changes it.** Leave the rest of its file as it is.

## The journeys

- One file per area in `apps/web/e2e/`. A ticket adds steps for the screens and messages it changes to that area's journey.
- One topic per file: separate files run in parallel, and a failure in a `serial` `when` skips only its later tests. Start a new file for a new topic, and split one that passes the file budget. A journey file never fails CI for time, but past about 60 s there, look at splitting it by topic.
- Each journey creates its own User and Venue in `test.beforeAll`, sets up what it isn't testing through the API with `e2e/seed.ts`, and logs in through the UI. Journeys share no data.
- Change Week with `goToWeek` from `e2e/seed.ts`. It waits for the new Week's heading, because the address changes first, while the old Week's links are still on screen. Lint (`code-style/no-week-link-click`) reports a direct click on them. To act while the next Week is still loading, use `clickWeekLinkWithoutWaiting`.
- Always run against the real stack (local Supabase), with no auth bypass.
- Rule variants that show the same message belong in API tests.
- The CI report's **Slowest web tests** table only informs: it shows which journey to split by area, or slim by moving rule variants to API tests.

These are the only shared Playwright files:

- `e2e/seed.ts`
- `e2e/journey-page.ts`: the page, the per-step screenshot and close-ups
- `e2e/record-gif.ts` and `e2e/gif-of-shots.ts`: the GIF of chosen steps for a PR
- `e2e/gif-pointer.ts`: the pointer drawn into a GIF
- `e2e/help-screen.ts`: the rings and close-ups of the help screens
- `e2e/phone-fit/check.ts`: the checks that a screen fits a phone

## Time

The journey runs on real time. It plans Shifts two Weeks ahead, so none starts during a run. A step that needs a started Shift uses last Week. Rules about the moment a Shift starts and clock changes belong in API, React or shared tests (`SKILL.md`).

## Key screens

`e2e/key-screens.screens.ts` isn't a journey. It holds one `toHaveScreenshot` step per curated screen, named after the screen, and grows only when a screen a reviewer should see is added (`docs/developing/key-screens.md`). The browser, API and dev seed all run at one fixed instant, so a PNG changes only when its screen does.

## What lint checks

Lint reports a nested `when` here, through `nested-when/no-restricted-syntax` (`packages/eslint-config/src/configs/tests.ts`). Review checks the rest of *Scenarios*.

## `eslint-suppressions.json`

Its `nested-when/no-restricted-syntax` counts are the nested `when`s each old file still has, Vitest's too. CI fails when the total rises.

- One new nested `when` in a listed file reports all of them: move yours out.
- After changing a listed file, run `pnpm lint:prune <file>` to save its lower count. Until you do, the commit hook, `pnpm lint:changed` and CI's check of changed files fail. A count left too high in a file you didn't change (two PRs tidied it) passes, and the next PR to change that file prunes it.
- After splitting a file: `pnpm exec eslint <new files> --suppress-rule nested-when/no-restricted-syntax && pnpm lint:prune <original> <new files>`. After renaming one, leave out `<original>`.
- On a merge conflict: `git checkout origin/main -- eslint-suppressions.json`, then `pnpm lint:prune <the files you tidied>`.
- A PR that adds or widens a lint rule, so that a count rises, needs the `lint-rule-change` label, added before its last push.
