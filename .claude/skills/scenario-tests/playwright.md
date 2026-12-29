# Playwright tests

Read `SKILL.md` first: its rules apply here, except where this file says otherwise.

## Scenarios

The clicks, typing, page loads and route changes go in the hooks of a `test.describe('when …')`, and an after hook undoes them. A `test` only checks:

```ts
test.describe("when the Owner changes Sam's Tuesday Shift without saving", () => {
  test.beforeAll(async () => {
    await samsShift(1, '09:00–17:00').click();
  });
  test.afterAll(discardEditShiftChanges);

  test.describe('when Start moves to 08:00', () => {
    test.beforeAll(async () => {
      await answeredAfter(() => pickTime(editShiftDialog(), 'Start', '08:00'));
    });

    test("warns of 9 hours' rest since Monday's Shift", async () => {
      await expect(editShiftDialog()).toContainText('Only 9h rest since');
    });
  });
});
```

Where the file shares one page, use `test.describe.serial` with `test.beforeAll` and `test.afterAll`. This departs from `SKILL.md`: tests share the page and build on each other in order, with no fresh scenario for each. Where scenarios are independent, use `test.beforeEach`. The whole example is in `apps/web/e2e/rest-warnings.e2e.ts` (that file's tests that still click are older).

**Changing an old journey test** moves that test to this pattern in the same PR. Lint counts actions, so it can pass on an old test you edited.

## The journeys

- One file per area in `apps/web/e2e/`. A ticket adds steps for the screens and messages it changes to that area's journey.
- One topic per file: a serial file runs in order on one page, so a failure skips the tests after it, which is fine, and separate files run in parallel. Start a new file for a new topic, and split one that passes the file budget. A journey file never fails CI for time, but past about 60 s there, look at splitting it by topic.
- Each journey creates its own User and Venue in `test.beforeAll`, sets up what it isn't testing through the API with `e2e/seed.ts`, and logs in through the UI. Journeys share no data.
- Change Week with `goToWeek` from `e2e/seed.ts`. It waits for the new Week's heading, because the address changes first, while the old Week's links are still on screen. Lint (`code-style/no-week-link-click`) reports a direct click on them. To act while the next Week is still loading, use `clickWeekLinkWithoutWaiting`.
- Always run against the real stack (local Supabase), with no auth bypass.
- Rule variants that show the same message belong in API tests.
- The CI report's **Slowest web tests** table only informs: it shows which journey to split by area, or slim by moving rule variants to API tests.

These are the only shared Playwright files:

- `e2e/seed.ts`
- `e2e/journey-page.ts`: the page, the per-step screenshot and close-ups
- `e2e/help-screen.ts`: the rings and close-ups of the help screens

## Time

The journey runs on real time. It plans Shifts two Weeks ahead, so none starts during a run. A step that needs a started Shift uses last Week. Rules about the moment a Shift starts and clock changes belong in API, React or shared tests (`SKILL.md`).

## Key screens

`e2e/key-screens.screens.ts` isn't a journey. It holds one `toHaveScreenshot` step per curated screen, named after the screen, and grows only when a screen a reviewer should see is added (`docs/testing-and-ci.md`, **Key screens**). The browser, API and dev seed all run at one fixed instant, so a PNG changes only when its screen does.

## What lint checks

`code-style/no-action-in-test` reports an action written in a `test` (a click, page load, clock call or API write), and a call there to a shared helper named in the rule (`packages/eslint-config/src/rules/no-action-in-test.ts`) or to a function of the file's own that acts.

It can't see these, which go in hooks too:

- a method: `screen.open(page)`
- a function passed by name: `inMore(discard)`
- a helper declared with `let` and assigned in a hook

## `eslint-suppressions.json`

It counts the actions each old file still has in tests. CI fails when the total rises.

- One new action in a listed file reports all of them: move yours into a hook.
- After changing a listed file, run `pnpm lint:prune <file>` to save its lower count. Until you do, the commit hook, `pnpm lint:changed` and CI's check of changed files fail. A count left too high in a file you didn't change (two PRs tidied it) passes, and the next PR to change that file prunes it.
- After splitting a file: `pnpm exec eslint <new files> --suppress-rule code-style/no-action-in-test && pnpm lint:prune <original> <new files>`. After renaming one, leave out `<original>`.
- On a merge conflict: `git checkout origin/main -- eslint-suppressions.json`, then `pnpm lint:prune <the files you tidied>`.
- A PR that adds or widens a lint rule, so that a count rises, needs the `lint-rule-change` label, added before its last push.
