# Host the web app and API on Render, run migrations from GitHub Actions, and serve both from one origin

Production runs on a hosted Supabase project (Auth and Postgres, in `eu-west-1`) plus two Render services described in `render.yaml`: the API as a Node web service (`rota-ready-api`) and the web app as a static site (`rota-ready`). Both are on Render's free plan for the MVP, tracking `main`. The API runs in Frankfurt, Render's closest region to Ireland, which adds a few tens of milliseconds to each database round trip.

## Migrations run before the deploy, from CI

Render's pre-deploy command is only on paid plans, so neither service deploys itself (`autoDeployTrigger: off`). When CI passes on `main`, a `deploy` job runs `prisma migrate deploy` against production, then deploys the API and waits for it to go live, then does the same for the web app. Each deploy goes through the service's deploy hook with `ref=<commit SHA>`, so Render builds exactly the commit that was tested and migrated, and `.github/scripts/render-deploy.sh` polls Render's API until that deploy is `live`, failing the job if it fails or times out. The job runs in a GitHub `production` environment that holds the secrets, and runs on `main` are never cancelled part-way.

That order means each layer briefly runs against the newer layer beneath it, so changes must be backwards compatible in two places: every migration must work with the API that's already running, and every API change must work with the web app that's already running. Add first; remove in a later deploy.

Prisma reads every column its model declares, even ones the code never uses. So the PR that stops the code using a column also removes it from `schema.prisma`, with no migration, and a later PR drops it once that's live.

## Migrations are atomic and linted

Prisma runs a migration's statements one at a time, not in a transaction, so a migration that fails part-way would leave production half-applied and block every later migration until someone repaired it by hand. So every new migration is wrapped:

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
-- the statements Prisma generated
COMMIT;
```

A failed migration then rolls back completely and the deploy stops. The lock timeout makes a migration that's waiting behind a long-running query give up after five seconds, instead of holding up every request that touches the table while it waits. Prisma generates migrations without the wrapper, so it's added by hand after `prisma migrate dev --create-only`.

On every pull request, `pnpm lint:migrations` checks the migrations the PR adds or changes, never the ones already on `main`. It fails a migration that isn't wrapped or that edits one already on `main`, and runs squawk, which flags statements that break the running API or lock busy tables: dropping or renaming a column or table, adding a required column, adding a constraint to an existing table without `NOT VALID`, and the like. `.squawk.toml` turns off two of squawk's default rules:

- **`require-concurrent-index-creation`**: `CREATE INDEX CONCURRENTLY` can't run inside a transaction. At today's table sizes a plain index build locks a table for milliseconds.
- **`require-statement-timeout`**: a slow but legitimate data backfill shouldn't be failed. The lock timeout covers the danger to the running app.

When a statement has to break a rule on purpose, such as the final drop of expand-then-contract, put `-- squawk-ignore <rule>` on the line above that one statement, naming only the rules it needs. `squawk-ignore-file` isn't allowed. The PR description must link the earlier, already-deployed PR that stopped the app using what's being dropped or renamed.

A linter only reads the SQL, so on pull requests that add or change a migration, CI also runs `pnpm test:migrations`: it checks out the base branch in a temporary folder, swaps in the PR's migrations folder, and runs the base branch's API tests against the result. That's the API still running in production while the new migrations apply, so a failing base test means the migration would break production for the length of the deploy. It catches schema changes squawk can't judge, such as a `squawk-ignore`d drop of a column the old API still reads. The tests run on an empty database, so it proves the old code works with the new schema, not with data a migration rewrote. So a migration test runs only the migrations it names, never "every migration after X": otherwise `main`'s copy of it runs the next PR's migrations too, and a later contract step (such as dropping a trigger it checks) fails `test:migrations` and needs a test-only PR first. A PR with no migration changes skips it in seconds. It adds about a minute to a PR that has migrations, and needs the local Supabase stack, like `pnpm test`.

Neither check proves the migrations build the schema the API was generated from, so every CI run also runs `pnpm db:check-migrations`. It applies every migration to a throwaway database through `prisma migrate diff --from-migrations --to-schema --exit-code`, holding the security baseline lock from `apps/api/__test__/fresh-database.ts`, and drops the database again. It fails on any difference, with the SQL that would close it. Two kinds of difference don't count:

- **What Prisma can't model**, such as raw-SQL `CHECK` constraints, row-level security, policies and grants. Prisma's diff leaves these out on both sides, so they need no filter.
- **What only removes**: tables, columns, indexes, constraints and enum types the migrations create but `schema.prisma` no longer declares. That's the first half of expand-then-contract, where a column leaves `schema.prisma` one deploy before a migration drops it. The check lists them as waiting to be dropped and passes.

## API changes are checked against the running web app

The same rule covers API responses. On every pull request, CI runs `pnpm check:base-web`: it checks out the base branch in a temporary folder, swaps in the PR's `packages/shared/src`, and runs the web typecheck of the base branch's web app. That's the web app still open in Owners' browsers while the API deploys, so a type error means the PR removed or changed something it still reads. The failure names each file in the base branch's web app and the error, then says what to do.

When it fails, add first and remove later:

1. The PR keeps the old field or endpoint and adds the new one beside it, and the PR's web app uses the new one.
2. Merge and deploy. The web app still open in browsers keeps working with the old field.
3. A small follow-up PR removes the old field, once the base branch's web app no longer reads it.

A new error code passes too. The web app still open in browsers has its own list of codes, so an unknown one gets its fallback message ([ADR-0005](0005-i18n-english-only-with-typed-keys.md)). The exception is a code sent with status 502, 503 or 504, which that app shows as the API being unreachable (`failureOf` in `apps/web/src/lib/api/api.ts`). Before the typecheck, the check gives the base web app its generic message for each code added to `apiErrorCodeSchema`. A removed or renamed code still fails. A new code must not be one an old request can now get where it used to succeed.

The check types the whole base web app against the whole shared package, not only response types, so a changed request schema or shared helper the base web app uses fails it too. The same three steps apply. It installs with the PR's `packages/shared/package.json` and `pnpm-lock.yaml`, in the temporary folder only, so a dependency bump in `packages/shared` doesn't look like a broken API, and only type errors in `apps/web` fail it: errors elsewhere print as a warning. It only sees what the types show: a field that keeps its type but changes meaning passes. It needs no database, so it runs in parallel with the other jobs and is not part of the deploy.

A new validation message passes, with its text in the same PR. The web app still open in browsers has its own copy of `packages/shared` and the API sends error codes, never `validationMessage` keys, so it can't meet the new key. Before the typecheck, the check gives the base web app a placeholder text for each name added to `validationMessage`. A name the base already has gets none, so removing or renaming one the web app reads still fails. If the API ever sends a message key, remove this exception.

## One origin, no CORS

The static site rewrites `/api/*` to the API service, so the browser only ever talks to `https://rota-ready.onrender.com`, just as it talks to the Vite proxy in development. The API needs no CORS configuration and `VITE_API_URL` stays empty.

## Database connection

Both the CI migrations and the API use Supabase's **session pooler** connection string (port 5432, user `postgres.<project-ref>`). The direct connection is IPv6-only without a paid add-on, and neither GitHub's runners nor Render can rely on IPv6. The transaction pooler is meant for serverless functions and doesn't support prepared statements.

## Considered Options

- **Render pre-deploy command for migrations**: simpler, but paid only. Revisit if the API moves to a paid plan. It wouldn't remove the need for backwards-compatible migrations, since the old API keeps serving until the new one is healthy, so the linter stays either way.
- **Migrations in their own PRs**: makes "add first" the default, but splits every feature in two, and the journey can't test a migration on its own. Rejected.
- **Concurrent index builds**: once tables are large enough for an index build to matter, allow an unwrapped migration that contains only `CREATE INDEX CONCURRENTLY` or `DROP INDEX CONCURRENTLY`, with the concurrent rule on for it. Not needed yet.
- **Running migrations when the API starts**: every instance would race to migrate, and a failed migration would take the API down instead of failing the deploy. Rejected.
- **Vercel for the web app and Fly.io for the API**: faster static hosting, but two providers and a Dockerfile to maintain. Rejected for the MVP.
- **CORS between two origins**: works, but adds a config surface the development setup doesn't have. Rejected while the static site can proxy.
- **Fire-and-forget deploy hooks**: simpler, but the job would go green while a Render build was still failing, and the web app could go live before the API it needs. Rejected.

## Consequences

The free API spins down after 15 minutes without traffic and takes about a minute to wake, so the first request after a quiet spell is slow. Moving off Render means replacing `render.yaml`, the `/api/*` rewrite and the two deploy-hook steps in `ci.yml`; the app code has no Render-specific parts.
