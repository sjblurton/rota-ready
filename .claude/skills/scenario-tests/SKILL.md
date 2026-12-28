---
name: scenario-tests
description: Scenario-based test structure (describe "when…" + beforeEach setup + focused it). Use whenever writing, updating or refactoring unit, integration or Playwright tests (vitest, jest, testing-library, playwright), including refactoring an existing test file without losing coverage.
---

# Scenario-based tests

## Rules (apply to all new or updated tests)

- Isolate each situation in a `describe` block, usually named starting with `when` or `if`.
- Set up the scenario in that block's `beforeEach()`, including rendering, fixtures, and user interactions. Use async setup when needed.
- Nest scenario blocks when a situation builds on an earlier one; each nested block's `beforeEach()` sets up its additional conditions.
- Keep `it` or `test` blocks focused on asserting the outcome named in their description. Prefer one assertion per test; use only a handful when they express one inseparable outcome.
- Give separate outcomes separate tests, and keep each test independent with a fresh scenario and cleanup between tests where needed.
- Assert on what users see: text, role, label or accessible name. Never assert on class names.
- Keep each test file self-contained (WET is fine): no shared `testUtils` file. Small local helpers inside the file are OK if the scenario stays clear in its `beforeEach()`. Rota Ready's API tests have one exception, described in *Rota Ready specifics*.
- Don't repeat the same setup in two `beforeEach` blocks (e.g. filling the same form twice). Nest the scenarios so the setup runs once, and hang the other outcomes off that one branch.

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

## Patterns (React + vitest + testing-library)

- **Shared `user`**: declare `let user: ReturnType<typeof userEvent.setup>;` in the outermost scenario that interacts, assign `user = userEvent.setup()` in its `beforeEach`. Nested blocks reuse it.
- **Fake timers + userEvent**: if the file uses `vi.useFakeTimers({ shouldAdvanceTime: true })`, set up the user with `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })`. Otherwise every keystroke waits for the fake clock to tick in real time (≈40% of runtime spent idle).
- **Timeouts**: each `beforeEach` gets its own `hookTimeout` (10s); only the `it` body counts toward `testTimeout` (5s). Putting the heavy interaction in `beforeEach` and keeping `it` to assertions keeps tests well clear of the timeout.
- **Settle before acting**: before clicking a button that re-enables asynchronously (e.g. Save after fixing validation), wait for it to be enabled; before a sync assertion, wait for the state it depends on (e.g. `await findByText(error)`). Faster runs expose races that slow runs hide.
- **Other shared handles** (e.g. a `setOpen` returned from a render helper) follow the same `let` + assign-in-`beforeEach` pattern.
- **Mocks**: Rota Ready doesn't mock its own code, the API, the database, or auth (see *Rota Ready specifics* below). If an external boundary really must be stubbed in a component test, `vi.mock(...)` is hoisted and must stay in each test file, with return values set in that file's top-level `beforeEach`.
- **Parameterised cases**: use `describe.each(...)('when …%s', …)` with a `beforeEach`, not `it.each` with setup in the body.
- **Intermediate assertions**: a check made mid-flow ("error shows, then fix, then error clears") becomes an `it` in the parent scenario plus a nested `describe('when … is fixed')` whose `it` checks the after-state.
- **Waiting**: settle async state in `beforeEach` (`await screen.findBy…`, `await waitFor(...)`) so `it` blocks can stay synchronous `getBy`/`queryBy` assertions where possible. 
- **Asserting removal**: use `waitForElementToBeRemoved`, which also proves the element was there first. It throws if the element is already gone when called, so start it *before* the interaction and await it *after*, then keep the `it` synchronous:
  ```ts
  beforeEach(async () => {
    const errorRemoved = waitForElementToBeRemoved(screen.getByText('Name is required'));
    await user.type(screen.getByLabelText('Name'), 'Alice');
    await errorRemoved;
  });
  it('removes the required error', () => {
    expect(screen.queryByText('Name is required')).not.toBeInTheDocument();
  });
  ```
- **Don't re-assert the `beforeEach` wait**: an `it` that checks the same thing its `beforeEach` already awaited (e.g. `waitFor(() => expect(mutateAsync).toHaveBeenCalled())` then `it` → `toHaveBeenCalled()`) can never fail on its own. Assert something more specific (the payload) or drop it.
- **Don't repeat incidental assertions**: when many scenarios end with the same side effect (e.g. modal closes after save), assert it in one dedicated scenario and let the others assert only their distinguishing outcome.
- **Large files**: split by area into self-contained `Component.<area>.test.tsx` files, each with its own mocks and setup. Shared *data* (fixtures, base payloads) can live in `Component.fixtures.ts`. Separate files also run in parallel.
- Keep any global guards the file already has (e.g. `afterEach` asserting `console.error` was not called).
- Remove debugging leftovers (`screen.debug()`, `logTestingPlaygroundURL()`).

## Rota Ready specifics

These follow from the spec (#1) and ADRs, and take precedence over the generic patterns above.

- **Which layer a new test goes in:**
  - A rule the API enforces (a status, a response body, an email, a 404): an API HTTP test next to the route. This is the default.
  - A pure calculation in `packages/shared`: a Vitest unit test with its instants passed in. Web logic follows **Front-end tests** below.
  - What the user sees, and the wiring between screens, real email and Supabase Auth: journey steps, as **Playwright, where it fits** describes.
  - A race on a row lock: an API test, written as described under *Race scenarios* below.
  - Migration safety: the CI checks in ADR-0006, not a test.
  - Coverage is reported for information only; it isn't a target.
- **The journey is the front end's main test.** The Playwright journey covers the main flows through the browser against the real database. Don't add a web unit test or a renderHook test for code the journey drives, as long as you can name the journey step that drives it (put that name in the PR body). If you can't find one, add a journey step for the Owner's path, or a unit test when a journey step would be slow or awkward.
- **Unit and integration tests are for edge cases and logic with many cases**: regexes, parsing, date and time maths, ranking or matching rules, sums.
- **API tests keep API coverage high.** Never delete an API test because the journey also reaches that code.
- **Check the journey's coverage before adding a web unit test.** The CI report's _Web (journey)_ line and its **Less coverage than `main`** table show what the journey reaches (`docs/testing-and-ci.md`, **Journey coverage**). A file shown with no line run can be one a step does run, because the journey's coverage misses extra tabs and navigations the app starts itself, so read the journey's own tests (`apps/web/e2e/`) for a step that shows the file before adding a unit test for it. A file the journey covers needs no web unit test for the lines it runs; a branch it misses is a reason for a journey step, or for a unit test when a step would be slow. Never delete an existing test on a guess: check the file's journey coverage in the report first.
- **No fakes of our own system.** No MSW, no mocked API client, no mocked Prisma, and no mocked auth or venue-membership checks. The only fakes are at outside boundaries passed into `createApp({ db, clock, emailSender, authConfig, staffLinkKey, answerModel })`: the in-memory email outbox, a fixed `clock`, a test signing key in `authConfig`, and a scripted `answerModel` standing in for Anthropic (ADR-0012).
- **API integration tests** (Vitest, real Postgres, files in parallel with one database per worker, truncate before each test): the outer `beforeEach` builds the app and seeds the scenario through HTTP or the database; nested `describe('when …')` blocks make the request; `it` blocks assert the status, the body, the database row or the outbox. Prefer the response or a follow-up request. Check a row only when the outcome isn't visible through the API, such as nothing being stored, so a schema change or rename doesn't force test edits. Global migrate and truncate setup lives in Vitest config, which doesn't count as a shared `testUtils` file.
- **Service tests** (ADR-0010, ADR-0019): HTTP tests are the default, in `<endpoint>.test.ts` inside the endpoint's `__test__/` folder, which holds tests of the endpoint as a whole (a unit test named for one code file, such as `draft-prompt.test.ts` or `draft-prompt.caps.test.ts`, matched on the part of its name before the first dot, sits beside `draft-prompt.ts` instead) (`roles/add-role/__test__/add-role.test.ts`, ADR-0024). Tests that span endpoints, and migration tests, sit in the area's `__test__/`, named for the rule they cover. A `<endpoint>-service.test.ts` that calls a service directly is allowed only when a rule has more combinations than the HTTP tests cover comfortably. It runs against real Postgres with the same seed and clock helpers, and never fakes our own code.
- **Shared API test infrastructure**: API tests share four files, and nothing else.
  - `apps/api/__test__/test-app.ts` starts the app with the outside-boundary fakes (a test signing key, a random Staff Link key, and a logger that records to memory so a test can check what was logged), and signs tokens and sends requests against it. It also holds the `clock`: a fixed instant (`DEFAULT_NOW`) unless a test sets its own with `app.setClock(...)`. Later fakes, such as the email outbox, belong here too.
  - `apps/api/__test__/seed.ts` holds seed factories such as `createUser`, `createVenueFor` and `createActiveStaffMember`, with defaults each test can override.
  - `apps/api/__test__/worker-database.ts` gives the URL of the current Vitest worker's own database, for a test that connects to Postgres without the app.
  - `apps/api/__test__/fresh-database.ts` migrates a new database (`migrateFreshDatabase`, which the journey's run database uses too) and holds the security baseline lock (`withSecurityBaselineLock`) for a migration test that applies migrations itself; `pnpm db:check-migrations` (`apps/api/scripts/check-migrations-match-schema.ts`) takes the same lock. The security baseline changes roles every database on the server shares, so two runs applying it at once fail with `tuple concurrently updated`.

  Every scenario's data is still created by explicit calls in its own `beforeEach` (`await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' })`), so the scenario reads from the test file alone. Pass every value a test asserts on; never assert on a value a factory defaulted. Shared fixtures that create data without being called, such as a global `beforeEach` or a factory that seeds more than it says, are not allowed.
- **Test file budget**: CI judges each test file against the median file time of the same run, so a slow runner, which slows every file together, leaves each file's multiple about where it was. It warns when a file takes over **3×** the median. It fails a PR that adds or changes a file taking over **8×**, or over **30 s** whatever the median (`pnpm test:file-times origin/main`); a file the PR doesn't touch, and any file on `main`, only warns. The multiples are set from CI's runners; a local run, with more workers, slows some files more than others, so it can judge differently. Even on CI a file's multiple moves between runs (up to about 1.5× on the same commit), so a file near the warn line can be warned on one run and not the next. A warned file shows as a warning annotation and in the CI report comment's **Slowest API tests** table when it is among the 3 slowest or fails CI. A warning is information, not a to-do: splitting lowers the median and flags the next tier, so chasing warnings fragments the suite. A route's tests start in `<endpoint>.test.ts`; split one by situation only when CI fails on it (it fails only for a file your PR changed), or when the PR is already reworking that file: self-contained `<endpoint>.<situation>.test.ts` files (`rota.send-updates.emails.test.ts`, `rota.send-updates.tenancy.test.ts`), each with its own setup. A journey file (`.e2e.ts`) has its own soft limit, about 60 s in CI: past it, look at splitting the file by topic. It doesn't fail CI.
- **Dev-seed tests**: each area of the dev seed has its own file, `apps/api/src/dev-seed/__test__/dev-seed.<area>.test.ts`, holding one scenario that checks that area through the API in a single `it`. A file that seeds `2026-01-07` starts from `startTestAppOnBusyVenue('2026-01-07')` in `beforeEach`: the run seeds the busy Venue once for that date and each test gets its own copy of the seeded database. A file that needs another date seeds in `beforeEach` itself and calls `allowSlowHooks()`. Extend the file for the area, or add one for a new area; `dev-seed.reseed.test.ts` and `dev-seed.bank-holidays.test.ts` test reseeding itself and use `seedSmallVenue`. Seeding is the slow part, so a second busy-Venue seed in a file puts it over the test file budget's 8× line.
- **Tenancy scenarios**: every venue-scoped route gets a `describe('when a member of another venue requests it')` block that asserts 404.
- **Email scenarios** check both who received an email and who did not, in separate `it` blocks.
- **Race scenarios** force the interleaving. Hold the row lock from a second database connection, wait until the request is blocked on it, commit the competing change, then await the response. For the Staff Member row, use `holdStaffMemberLock` from `apps/api/__test__/test-app.ts`, for the Venue row, `holdVenueLock`, for the User row, `holdUserLock`, and for the Rota row, `holdRotaLock`. When the competing change is another request, such as a second tab, pass both requests to the lock's `releaseInOrder`: it queues them behind the held lock in that order, then releases it, so Postgres hands the lock to each in turn. Requests fired together with `Promise.all` may not interleave, so they can pass without the lock. Check that the test goes red when the lock is removed.
- **Time scenarios** set the injected clock in `beforeEach`; use `describe.each` for the March and October clock-change cases.
- **No result depends on the day a test runs.**
  - API tests run on the fixed default clock, and a test that depends on time sets its own.
  - React and shared tests never read the clock. Pass in the instants a test needs.
  - The Playwright journey runs on real time. It plans its Shifts two Weeks ahead of today, so none starts during a run. When a step needs a Shift that has started, it uses last Week, where every Shift has.
  - Rules about the moment a Shift starts and clock changes are tested in API, React or shared tests at fixed instants. A daylight saving bug gets its test there.
  - The key screens (`e2e/key-screens.screens.ts`) run at one fixed instant in the browser, the API and the dev seed they show, so their PNGs only change when a screen does.
  - Only JWT expiry and unique values (such as the journey's sign-up email) read real time.
- **Front-end tests** only for logic that's hard to check by hand (e.g. grid layout) or that depends on time passing (e.g. "No reply"). Everything else is covered by API tests and Playwright.
- **Playwright, where it fits**: the journeys in `apps/web/e2e/`, one file per area, grow with each ticket, adding steps for the screens and messages it changes to the journey for that area. Each journey creates its own User and Venue in `test.beforeAll`, sets up what it isn't testing through the API with `e2e/seed.ts`, and logs in through the UI, so journeys share no data and run in parallel. `e2e/seed.ts`, `e2e/journey-page.ts` (the page, the per-step screenshot and close-ups) and `e2e/help-screen.ts` (the rings and close-ups of the help screens) are the only shared Playwright files. The key screens are not a journey: `e2e/key-screens.screens.ts` holds one `toHaveScreenshot` step per curated screen, named after the screen, and grows only when a screen a reviewer should see is added (`docs/testing-and-ci.md`, **Key screens**). Rule variants that show the same message belong in API tests. Write the tests as **Playwright scenarios**, below. Always run against the real stack (local Supabase), with no auth bypass. The CI report comment's **Slowest web tests** table lists the 3 slowest journey files. It only informs, to show which journey to split by area or slim by moving rule variants into API tests.
- **Playwright scenarios**: each `test` checks the one outcome it is named after. The clicks, typing, page loads and route changes go in the hooks of the `test.describe('when …')` around it, and an after hook undoes them. A situation that builds on another nests inside it. Where the file shares one page, use `test.describe.serial` with `test.beforeAll` and `test.afterAll`; where scenarios are independent, `test.beforeEach`. Copy `when the Owner changes Sam's Tuesday Shift without saving` in `apps/web/e2e/rest-warnings.e2e.ts`; that file's tests that still click are older.
- **One topic for each journey file.** A serial file runs in order on one page, so a failure skips the tests after it, and separate files run in parallel. Start a new file for a new topic, and split one that passes the file budget above.
- **Changing an old journey test** moves that test to the pattern in the same PR. Lint counts actions, so it can pass on an old test you edited.
- **What lint checks** (`code-style/no-action-in-test`): an action written in a `test`, such as a click, a page load, a clock call or an API write, and a call there to a function of the file's own that acts or to a shared helper named in the rule (`packages/eslint-config/src/rules/no-action-in-test.ts`). It can't see a method (`screen.open(page)`), a function passed by name (`inMore(discard)`), or a helper declared with `let` and assigned in a hook. Those go in hooks too.
- **`eslint-suppressions.json`** holds how many such actions each old file still has. CI fails when the total rises.
  - One new action in a listed file reports all of them: move yours into a hook.
  - After changing a listed file, save its lower count: `pnpm lint:prune <file>`. The commit hook, `pnpm lint:changed` and CI's check of your changed files fail until you do. A count left too high in a file you didn't change (two PRs tidied it) passes, and the next PR to change that file prunes it.
  - After splitting a file: `pnpm exec eslint <new files> --suppress-rule code-style/no-action-in-test && pnpm lint:prune <original> <new files>`. After renaming one, leave `<original>` out.
  - On a merge conflict in it: `git checkout origin/main -- eslint-suppressions.json`, then `pnpm lint:prune <the files you tidied>`.
  - A PR that adds or widens a lint rule, so that a count rises, needs the `lint-rule-change` label, added before its last push.

## Refactoring an existing test file without losing coverage

1. **Baseline coverage** – run only the target tests with coverage scoped to the component folder, saving the report:
   `npx vitest run <dir> --testTimeout=30000 --coverage --coverage.include='<dir>/**' --coverage.exclude='**/*.test.tsx' --coverage.exclude='**/*.stories.tsx' --coverage.reporter=text --coverage.reporter=json-summary --coverage.reportsDirectory=<scratchpad>/baseline`
   (Coverage slows tests; raise the timeout so slow tests don't fail spuriously.) Also add an extra `--coverage.include` for each component the tests drive that lives outside `<dir>` (check the imports), and use `--coverage.reporter=json` so you can compare per-statement hits afterwards.
2. **Behaviour inventory** – list every assertion in the old file (including mid-test ones) with an ID, e.g. `B12: EVERY_MONTH default day shows 1`. Coverage numbers alone don't detect a dropped assertion.
3. **Refactor** into scenarios following the rules above.
4. **Verify** – all tests pass; rerun coverage into `<scratchpad>/after` and compare per file (lines and branches must be >= baseline; better still, diff the statement/branch/function hit maps in `coverage-final.json` so nothing that was covered becomes uncovered); map every inventory ID to the new test(s) that cover it. Report the before/after table and the mapping. Note any deliberate de-duplications (rule: "don't repeat incidental assertions").
