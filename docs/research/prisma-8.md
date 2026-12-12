# Prisma 8: what it gives us, and is the upgrade worth it?

Spike for [#383](https://github.com/sjblurton/rota-ready/issues/383), researched on 2026-12-06. We're on Prisma `7.10.1` with `@prisma/adapter-pg`, Supabase Postgres 17 through the session pooler, Node `>=26` and TypeScript `~6.0`.

## Recommendation

**Wait for general availability (GA), then look again. Don't start now.** Prisma 8 is still a release candidate, and the docs say "No compatibility between release candidates is promised". Prisma 7 stays supported for at least a year after 8.0 ships. The gains that matter to us are real but small: date and time columns read as plain strings, and migrations run in one transaction without our wrapper. Neither is worth rewriting about 300 query call sites while Prisma 8's API can still change between release candidates. Look again once `8.0.0` is on npm and our ADR-0006 questions below have answers.

## Where Prisma 8 stands (question 5)

- npm `latest` is `prisma@8.0.0-rc.40`. The library packages, such as `@prisma/orm-postgres`, are at `8.0.0-rc.28`, numbered separately from the CLI. Prisma 7's last release is `7.10.1` (2026-10-19), now under npm's `prev` tag. Source: `npm view prisma dist-tags`, [GitHub releases](https://github.com/prisma/prisma/releases).
- No GA date. The [release status page](https://prisma.io/docs/orm/release-status?view=full) says "Prisma ORM 8 has not reached release 8.0 yet" and that the [changelog](https://www.prisma.io/changelog) will announce it. On 2026-09-09 the lead developer wrote that "the final 8.0.0 release is four to eight weeks out" ([blog](https://www.prisma.io/blog/is-prisma-8-ready-for-long-lived-production-apps)). That window has passed, and release candidates are still shipping. rc.26 to rc.28 came out on 2 and 3 December.
- The release status page says "Prisma ORM 7 keeps receiving bug fixes and security updates for 18 months from the day release 8.0 is published" ([release status](https://prisma.io/docs/orm/release-status?view=full)). The blog posts say 12 months ([March](https://prisma.io/blog/the-next-evolution-of-prisma-orm), [September](https://www.prisma.io/blog/is-prisma-8-ready-for-long-lived-production-apps)). Either way, nothing forces a move before 2028.
- `npx prisma` and `npm install prisma` now fetch Prisma 8, which doesn't read `schema.prisma` the Prisma 7 way. Our pinned `prisma: 7.10.1` and `pnpm exec prisma` already keep us on Prisma 7. Keep both.

## What it would give Rota Ready (question 1)

- **Speed and bundle size.** Prisma's own benchmark, run on one workload and one machine, gives Prisma 8 about 12,500 requests a second against Prisma 7's 8,300, which is 52% more. It puts the bundle at about 148.5 KB gzipped against 1.32 MB ([benchmark post](https://prisma.io/blog/prisma-next-performance-benchmark)). The post says it doesn't measure cold start. Our load is nowhere near either limit. Our cold start is Render's free plan waking up (about a minute, ADR-0006), not loading JavaScript. So neither the speed nor the bundle size gains us much.
- **Date and time columns read as strings.** `@db.Date` and `@db.Time` come back as ISO strings, through the codecs `pg/date-string@1` and `pg/time-string@1` in our emitted contract. Our API already uses `YYYY-MM-DD` and `HH:MM`. So `lib/local-date-column.ts`, `weekStartDate`, and `timeOfDay` and `wallClockTime` in opening hours could mostly go. `Timestamptz` stays a `Date`. This change is a gain as well as a cost. Nine fields change, not the 35 the issue counted, because that count included `@db.Timestamptz`.
- **Migrations are atomic without help.** "The whole run is one transaction" on PostgreSQL ([applying a migration](https://www.prisma.io/docs/orm/migrations/applying-a-migration)). Each operation can carry a precheck and a postcheck, and a re-run skips steps already done. Concurrent runs wait for each other. So the tool does the main job of ADR-0006's `BEGIN … COMMIT` wrapper.
- **Interactive transactions keep working.** `db.transaction(cb)` with `isolationLevel`, an optional `timeout`, and savepoint nesting through `tx.transaction` ([transactions reference](https://www.prisma.io/docs/orm/reference/transactions-and-runtime)). Our 22 `db.$transaction(async (tx) => …)` calls map across one to one.
- **Raw SQL stays raw.** `$queryRaw` becomes ``db.query(db.raw.sql`…`.returnsRow({…}).build())``. We have no advisory-lock helpers. Our locks are 6 `SELECT … FOR NO KEY UPDATE / FOR SHARE` queries plus 2 `$executeRaw` writes in `rota-data.ts`. They move across, but nothing we wrote goes away.
- **Other things we don't need now:** built-in middleware (query budgets, cache, lints), RLS policies in the contract, TypeScript migrations, data migrations, and `prisma skills sync` for agents.

## What it would cost

- **Queries.** About 106 Prisma call sites in `apps/api/src` production code and about 190 in tests (299 in total), all rewritten to the chained `db.orm.public.<Model>…` API. Smaller changes come with it: `_count` moves to the relation key, `whereUnique` takes only keys and unique constraints, `.cursor()` drops `skip: 1`, and enums come from `db.nativeEnums` ([PostgreSQL guide](https://www.prisma.io/docs/guides/upgrade-prisma-orm/postgresql)). Our `DbClient = Db | Prisma.TransactionClient` type and every data function's signature change too.
- **Migrations (question 2).** Prisma 8 doesn't read `prisma/migrations`. You run `db sign` against the live database, then a baseline `migration plan`. A new migration is a `migration.ts` plus an `ops.json`, which holds the SQL that runs, and Prisma checks both by hash. ADR-0006 piece by piece:
  - _Transaction wrapper:_ no longer needed, since the run is one transaction.
  - _`SET LOCAL lock_timeout = '5s'`:_ the docs don't mention session settings. A `rawSql()` first operation might work inside that transaction. Unverified.
  - _squawk:_ the docs don't mention linting. `ops.json` holds literal SQL and `prisma migration show` prints it, so `lint-migrations.sh` would need rewriting to pull the SQL out and lint it.
  - _`test:migrations`:_ the idea of running `main`'s API tests against the PR's migrations carries over, but the script swaps a folder and calls `prisma generate`, so it needs rewriting around `db migrate`. Hash checks may fail when a folder from another branch is swapped in. Unverified.
  - _The five `*.migration.*.test.ts` files_ read `migration.sql` straight from disk, and `__test__/global-setup.ts` runs `prisma migrate deploy`. All of these change.
  - The docs don't cover `CREATE INDEX CONCURRENTLY`, which runs outside a transaction. That matters to ADR-0006's "considered options".
  - ADR-0006 would need a superseding ADR for its "Migrations are atomic and linted" section.
- **Supabase (question 3).** `@prisma/adapter-pg` goes away. Prisma 8 talks to `pg` itself, and needs version 8.22 or later. It takes a `url`, our own `pg.Pool`, or a `pg.Client` ([transactions reference](https://www.prisma.io/docs/orm/reference/transactions-and-runtime)). Passing our own pool keeps `connectionTimeoutMillis: 2_000` and SSL settings. The session pooler supports prepared statements, so it should work. The docs say nothing about the transaction pooler, which we don't use. Prisma 8 needs PostgreSQL 15 or later, and we're on 17. Use `postgres17`, not the guide's `postgres18`. Our security baseline sits outside the contract. It is made of REVOKEs, a `private` schema and an event trigger that turns on RLS with no policies. The docs don't say whether `db sign` and `db verify` accept tables with RLS on and no policies. Contract policies are optional (`@@rls`), and `@@control` can mark tables Prisma shouldn't manage. This needs a live check. Supabase's `db.asUser(jwt)` is for RLS by JWT, which we don't do.

## Is there a route-by-route path? (question 4)

Yes, for PostgreSQL apps on Prisma 7 ([route-by-route guide](https://www.prisma.io/docs/guides/upgrade-prisma-orm/postgresql-incremental)). Prisma 7 is renamed to `@prisma/prisma7` and both clients run against one database. Prisma 8 reads our `schema.prisma` through `prisma7Schema(...)`. "Prisma ORM 7 owns schema migrations through phases 1 to 3", so ADR-0006 and both scripts keep working while routes move. Prisma 8 takes migrations over in phase 4 (`db sign`), and phase 5 removes Prisma 7. There are two caveats. Two clients means two connection pools, both counting against Supabase's connection limits. A transaction can't span both clients, so every route that shares a `tx` with a helper has to move as a unit.

## Experiment

In a scratch directory, `prisma@8.0.0-rc.40` with `@prisma/orm-postgres@8.0.0-rc.28` ran `prisma contract emit` against our unchanged `schema.prisma` with `prisma7Schema(..., { requiredCapabilities: [...postgres17, ...postgresDriver] })`. It emitted `contract.json` and `contract.d.ts` with no errors. We use no extensions that need packs, such as citext, and no `@ignore` or `Unsupported`, so the schema converts as is. We didn't run any query, `db sign` or migration against a database.

## Proposed slices if we upgrade after GA

None of these is a ticket yet. Each is one PR the journey can test. Raise them only once the user says yes.

1. **Both clients side by side.** Rename Prisma 7 to `@prisma/prisma7`, add Prisma 8, emit the contract in `build` and `typecheck`, and build both clients from one shared `pg.Pool`. Move `/health`, which runs `SELECT 1` in `app.ts`, as the first route.
2. **Opening hours and special days on Prisma 8**, deleting `timeOfDay` and `wallClockTime`. This proves the time-string gain.
3. **Unavailable dates and staff members.**
4. **Roles and departments.**
5. **Rota and shifts**, including the raw row locks and `findOrStartRota`. It is the largest slice, and may need splitting.
6. **Staff links and the Ask flow.**
7. **Migrations to Prisma 8.** `db sign` in CI and prod, the new `lint:migrations` and `test:migrations`, the rewritten migration tests, and an ADR superseding ADR-0006's migrations section. Needs the `lock_timeout` and squawk answers first.
8. **Remove Prisma 7.**

## Open questions to settle before slice 7

- Can a migration set `lock_timeout` for its transaction?
- Does `db sign` accept our tables with RLS on and no policies, plus the `private` schema and the event trigger?
- Can squawk lint `ops.json` SQL cleanly?
- Does swapping a PR's migrations into `main`'s checkout pass the hash and graph checks?
