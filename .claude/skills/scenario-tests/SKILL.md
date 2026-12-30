---
name: scenario-tests
description: Scenario-based test structure (describe "when…" + beforeEach setup + focused it). Use whenever writing, updating or refactoring unit, integration or Playwright tests (vitest, jest, testing-library, playwright), including refactoring an existing test file without losing coverage.
---

# Scenario-based tests

`describe('when …')` does the setup; each test checks one outcome. Playwright tests differ: each does one action and checks it (`playwright.md`, *Scenarios*).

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

Required reading beside this file. Where it differs from a rule here, it wins.

- API, service, race or dev-seed test: read [`api.md`](api.md).
- Web Vitest test (component, hook or plain function), or deciding whether to add one: read [`react.md`](react.md).
- Playwright test or key screen, or a `code-style/no-when-in-when` or `eslint-suppressions.json` failure: read [`playwright.md`](playwright.md).
- Restructuring an existing test file: read [`refactoring.md`](refactoring.md).

## Rules for every test

- `describe` names a situation, usually `when` or `if`. Its `beforeEach` does all the setup, interactions included.
- No `when` inside a `when`: each sets up its whole scenario, even one that builds on the last. In an old nested file, flatten only the `when`s you touch.
- `it` or `test` asserts only the outcome it names: one assertion, or a handful for one inseparable outcome. Each test is independent, with a fresh scenario and cleanup where needed.
- Assert what users see (text, role, label, accessible name), never class names.
- Each test file is self-contained (WET is fine): no shared `testUtils`, except the shared files `api.md` and `playwright.md` list. Small local helpers are OK if the scenario stays clear in `beforeEach`.
- A handle several `when`s use (`user`, a `setOpen`) is a `let` above them, assigned in a `beforeEach`.
- For cases, `describe.each(…)('when …%s', …)` with a `beforeEach`, not `it.each` with setup in the body.
- A mid-flow check ("error shows, fix it, error clears") is two `when`s: the second shows the error again and fixes it.
- An `it` that only repeats what its `beforeEach` waited for can never fail: assert something more specific (the payload) or drop it.
- When many scenarios end the same way (the modal closes), one asserts that and the others assert what differs.
- Keep the file's global guards (an `afterEach` asserting no `console.error`) and remove `screen.debug()` and other leftovers.

## Rota Ready specifics

From the spec (#1) and ADRs; these override anything generic above.

| What you're testing | Test |
| --- | --- |
| A rule the API enforces (status, body, email, 404) | API HTTP test next to the route: the default |
| A pure calculation in `packages/shared` | Vitest unit test, its instants passed in |
| What the user sees, wiring between screens, real email, Supabase Auth | Journey steps (`playwright.md`) |
| A race on a row lock | API test (`api.md`, *Race scenarios*) |
| Migration safety | CI's checks (ADR-0006), no test |

- **The journey is the front end's main test.** Before adding a web unit test, read `react.md`, *Whether to add one*. Coverage isn't a target.
- **No fakes of our own system:** no MSW, mocked API client, mocked Prisma, or mocked auth or venue-membership checks. The only fakes are the outside boundaries passed into `createApp({ db, clock, emailSender, authConfig, staffLinkKey, answerModel })`: the in-memory email outbox, a fixed `clock`, a test signing key, and a scripted `answerModel` standing in for Anthropic (ADR-0012).
- **No result depends on the day a test runs.** Only JWT expiry and unique values read real time. Clock changes and the moment a Shift starts are tested in API, React or shared tests at fixed instants (`describe.each` for March and October), and a daylight saving bug gets its test there. React and shared tests never read the clock: pass instants in.

## Test file budget

Split a file only when CI fails on it, or your PR is already reworking it: a warning is not a to-do, because splitting lowers the median and flags the next files. The limits are in `docs/testing-and-ci.md`, **The CI report**. `api.md`, `react.md` and `playwright.md` say how to split.
