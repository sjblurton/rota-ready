# API tests

Read `SKILL.md` first: its rules apply here.

## Integration tests

Vitest against real Postgres. Files run in parallel with one database per worker, truncated before each test.

- Each `describe('when …')` seeds through HTTP or the database and makes the request; `it` blocks assert the status, body, database row or outbox. An outer `describe` that names the route and starts the app isn't a `when`, so it stays.
- Prefer the response or a follow-up request. Check a row only when the API can't show the outcome (nothing was stored, say), so a schema change doesn't force test edits.
- Global migrate and truncate setup lives in Vitest config, which doesn't count as a shared `testUtils` file.

- Every venue-scoped route gets a `describe('when a member of another venue requests it')` that asserts 404.
- For an email, check who received it and who did not, in separate `it` blocks.
- Tests use the fixed default clock, and a time-dependent one sets its own in `beforeEach`.
- Never delete an API test because the journey also reaches that code: API tests keep API coverage high.

## Where a test file goes (ADR-0010, ADR-0019, ADR-0024)

- HTTP tests are the default, in `<endpoint>.test.ts` in the endpoint's `__test__/` folder: `roles/add-role/__test__/add-role.test.ts`.
- A unit test named for one code file sits beside that file instead. The match is on the name before the first dot: `draft-prompt.caps.test.ts` sits beside `draft-prompt.ts`.
- Tests that span endpoints, and migration tests, go in the area's `__test__/`, named for the rule they cover.
- `<endpoint>-service.test.ts` calls a service directly. Add one only when a rule has more combinations than HTTP tests cover comfortably. It uses real Postgres with the same seed and clock helpers, and fakes none of our code.

Split an over-budget file by situation, each new file with its own setup: `rota.send-updates.emails.test.ts`, `rota.send-updates.tenancy.test.ts`.

## Shared test infrastructure

API tests share these four files in `apps/api/__test__/`, and nothing else:

- `test-app.ts` starts the app with the outside fakes (test signing key, random Staff Link key, a logger that records to memory so a test can check it), signs tokens and sends requests. It holds the `clock`, fixed at `DEFAULT_NOW` unless a test calls `app.setClock(...)`. Later fakes belong here.
- `seed.ts` holds seed factories (`createUser`, `createVenueFor`, `createActiveStaffMember`) with defaults a test can override.
- `worker-database.ts` gives the current Vitest worker's database URL, for a test that connects to Postgres without the app.
- `fresh-database.ts` migrates a new database (`migrateFreshDatabase`, which the journey's run database uses too). A migration test that applies migrations itself holds `withSecurityBaselineLock`, as `pnpm db:check-migrations` does: the security baseline changes roles that every database on the server shares, so two runs at once fail with `tuple concurrently updated`.

Each scenario creates its own data by explicit calls in its `beforeEach`, so it reads from the test file alone:

```ts
await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
```

Pass every value a test asserts on, never a factory's default. No shared fixtures that create data uncalled (a global `beforeEach`, or a factory that seeds more than it says).

## Race scenarios

Force the interleaving: hold the row lock from a second database connection, wait until the request is blocked on it, commit the competing change, then await the response. Requests fired with `Promise.all` may not interleave, so they can pass without the lock. Check that the test goes red when the lock is removed.

- `test-app.ts` has `holdStaffMemberLock`, `holdVenueLock`, `holdUserLock` and `holdRotaLock`.
- When the competing change is another request (a second tab), pass both to the lock's `releaseInOrder`. It queues them in that order, then releases, so Postgres gives each the lock in turn.

## Dev-seed tests

One file per area of the dev seed, `apps/api/src/dev-seed/__test__/dev-seed.<area>.test.ts`, with one scenario. Unlike `SKILL.md`'s one outcome per `it`, a single `it` checks the whole area through the API, because seeding is slow. Extend the area's file, or add one for a new area.

- For date `2026-01-07`, call `startTestAppOnBusyVenue('2026-01-07')` in `beforeEach`: the run seeds the busy Venue once and each test gets a copy.
- For another date, seed in `beforeEach` and call `allowSlowHooks()`.
- Seeding is the slow part: a second busy-Venue seed in a file takes it over the 8× budget.
- `dev-seed.reseed.test.ts` and `dev-seed.bank-holidays.test.ts` test reseeding itself and use `seedSmallVenue`.
