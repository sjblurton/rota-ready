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
- One topic per file: separate files run in parallel, and a failure in a `serial` `when` skips only its later tests. Start a new file for a new topic.
- Each journey creates its own User and Venue in `test.beforeAll`, sets up what it isn't testing through the API with `e2e/seed.ts`, and logs in through the UI. Journeys share no data.
- Change Week with `goToWeek` from `e2e/seed.ts`, never by clicking a Week link: it waits for the new Week's heading, because the address changes first, while the old Week's links are still on screen. To act while the next Week is still loading, use `clickWeekLinkWithoutWaiting`.
- Always run against the real stack (local Supabase), with no auth bypass.
- Rule variants that show the same message belong in API tests.

These are the only shared Playwright files, beside a `setup.ts` that a folder of journeys shares:

- `e2e/seed.ts`
- `e2e/resize-window.ts`, `e2e/open-settings.ts`, `e2e/swipe.ts` and `e2e/required.ts`
- `e2e/mailpit.ts` (real email), and `e2e/anthropic-stub.ts` and `e2e/gov-uk-stub.ts` (outside services)
- `e2e/journey-page.ts`: the page, the per-step screenshot and close-ups
- `e2e/journey-coverage.ts`: records which code a journey ran; call `startJourneyCoverage` on a page you open yourself
- `e2e/record-gif.ts` and `e2e/gif-of-shots.ts`: the GIF of chosen steps for a PR
- `e2e/gif-pointer.ts`: the pointer drawn into a GIF
- `e2e/help-screen.ts`: the rings and close-ups of the help screens
- `e2e/phone-fit/check.ts`, `open-page.ts`, `open-settings.ts` and `larger-text.ts`: the checks that a screen fits a phone

## Faking an answer

A journey runs on our real API and Supabase Auth. Use `page.route` on either only to show how a screen copes with what the journey can't bring about on cue:

- **A request that fails:** an error status, or a dropped connection. Give it a `code` the real one sends when the test checks the words that code brings. An answer cut short, such as an empty event stream, is a dropped connection.
- **One that is slow or never answers:** hold it, then let the real one through, or fail it.
- **An old answer:** one the server gave before a change, or one with that change taken out.

Never make up a successful answer to set up data or to do the server's work: set data up through `e2e/seed.ts`. API tests prove what the server answers. A site that isn't ours, such as `wa.me`, can be stubbed. An old test that fakes more than this changes when a PR changes that test.

## Time

The journey runs on real time. It plans Shifts two Weeks ahead, so none starts during a run. A step that needs a started Shift uses last Week.

The one exception: a test whose labels depend on the day, such as a Week's heading, fixes the browser's clock with `page.clock.setFixedTime`, at a past date so the login stays valid.

## Key screens

`e2e/key-screens.screens.ts` isn't a journey. It holds one `toHaveScreenshot` step per curated screen, named after the screen, and grows only when a screen a reviewer should see is added (`docs/developing/key-screens.md`).
