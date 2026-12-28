---
name: scenario-tests
description: Scenario-based test structure (describe "when…" + beforeEach setup + focused it). Use whenever writing, updating or refactoring unit, integration or Playwright tests (vitest, jest, testing-library, playwright), including refactoring an existing test file without losing coverage.
---

# Scenario-based tests

`describe('when …')` does the setup; each test checks one outcome.

```ts
describe('when the submenu is reopened', () => {
  beforeEach(async () => {
    // Render the navigation, select a submenu item, and reopen the submenu.
  });
  it('keeps the current screen visible', () => {
    // Assert that the current screen is visible.
  });
  it('shows the current item as selected', () => {
    // Assert that the submenu item is selected.
  });
});
```

## Read the file for your test

The files beside this one are part of this skill. Before you write or change a test, read every one that matches: it is required for that case.

- Writing or changing an API test, including a service, race or dev-seed test: read [`api.md`](api.md).
- Writing or changing a React component or hook test: read [`react.md`](react.md).
- Writing or changing a Playwright test or key screen, or fixing a `code-style/no-action-in-test` or `eslint-suppressions.json` failure: read [`playwright.md`](playwright.md).
- Restructuring an existing test file: read [`refactoring.md`](refactoring.md).

## Rules for every new or updated test

- `describe` names a situation, usually starting `when` or `if`. Its `beforeEach` does all the setup: rendering, fixtures, user interactions.
- A situation that builds on another nests inside it and adds only its own setup, so the same setup is never written twice.
- `it` or `test` asserts only the outcome it is named after. Prefer one assertion, a handful when they are one inseparable outcome. Each test is independent, with a fresh scenario and cleanup where needed.
- Assert what users see: text, role, label or accessible name. Never class names.
- Each test file is self-contained (WET is fine): no shared `testUtils` file. Small local helpers are OK if the scenario stays clear in its `beforeEach`. The exceptions are the shared files listed in `api.md` and `playwright.md`.
- A handle that several blocks use (`user`, a `setOpen` from a render helper) is a `let` in the outer block, assigned in its `beforeEach`.
- For cases, use `describe.each(…)('when …%s', …)` with a `beforeEach`, not `it.each` with setup in the body.
- A mid-flow check ("error shows, fix it, error clears") becomes an `it` in the parent and a nested `describe('when … is fixed')` for the after-state.
- An `it` that only repeats what its `beforeEach` waited for can never fail: assert something more specific (the payload) or drop it.
- When many scenarios end the same way (the modal closes after a save), one scenario asserts that and the others assert what differs.
- Keep the file's global guards (such as an `afterEach` asserting no `console.error`), and remove debugging leftovers (`screen.debug()`).

## Rota Ready specifics

These follow from the spec (#1) and ADRs, and override anything generic above.

### Which layer a new test goes in

| What you're testing | Test |
| --- | --- |
| A rule the API enforces (status, body, email, 404) | API HTTP test next to the route: the default |
| A pure calculation in `packages/shared` | Vitest unit test, its instants passed in |
| What the user sees, and the wiring between screens, real email and Supabase Auth | Journey steps (`playwright.md`) |
| A race on a row lock | API test (`api.md`, *Race scenarios*) |
| Migration safety | CI's checks (ADR-0006), no test |

- **The journey is the front end's main test.** Unit and integration tests are for edge cases and logic with many cases (regexes, parsing, date and time maths, ranking, matching, sums); on the front end, only for logic that's hard to check by hand (grid layout) or depends on time passing ("No reply"). API tests and Playwright cover everything else.
- **Before adding a web unit test or `renderHook` test**, check the journey doesn't already drive the code. If you can name the journey step, don't add it; put that name in the PR body. If not, add a journey step for the Owner's path, or a unit test when a step would be slow or awkward. The same goes for a branch the journey misses.
  - The CI report's _Web (journey)_ line and **Less coverage than `main`** table show what it reaches (`docs/testing-and-ci.md`, **Journey coverage**). A file shown with no line run may still be run, because coverage misses extra tabs and navigations the app starts itself: look for a step in `apps/web/e2e/`.
- Never delete an API test because the journey also reaches that code, or any test on a guess: check the file's journey coverage first. Coverage isn't a target.

### In every layer

- **No fakes of our own system:** no MSW, mocked API client, mocked Prisma, or mocked auth or venue-membership checks. The only fakes are the outside boundaries passed into `createApp({ db, clock, emailSender, authConfig, staffLinkKey, answerModel })`: the in-memory email outbox, a fixed `clock`, a test signing key in `authConfig`, and a scripted `answerModel` standing in for Anthropic (ADR-0012).
- **Tenancy:** every venue-scoped route gets a `describe('when a member of another venue requests it')` that asserts 404.
- **Email:** check who received it and who did not, in separate `it` blocks.
- **No result depends on the day a test runs.** API tests use the fixed default clock, and a time-dependent one sets its own in `beforeEach`. React and shared tests never read the clock: pass instants in. The journey and key screens: `playwright.md`. Only JWT expiry and unique values read real time.
- **Clock changes and the moment a Shift starts** are tested in API, React or shared tests at fixed instants, with `describe.each` for the March and October changes. A daylight saving bug gets its test there.

## Test file budget

CI fails a PR that adds or changes a test file taking over 8× the run's median file time, or over 30 s (`pnpm test:file-times origin/main`). Everything else only warns, and a warning is not a to-do: splitting lowers the median and flags the next files. A local run can judge differently from CI, and a file near a line can be warned on one run and not the next.

Split a file only when CI fails on it, or your PR is already reworking it. Each new file is self-contained, with its own setup and mocks:

- API, by situation: `rota.send-updates.emails.test.ts`, `rota.send-updates.tenancy.test.ts`.
- React, by area: `Component.<area>.test.tsx`. Shared data (fixtures, base payloads) can go in `Component.fixtures.ts`.
- A journey file (`.e2e.ts`) never fails CI. Past about 60 s in CI, look at splitting it by topic.
