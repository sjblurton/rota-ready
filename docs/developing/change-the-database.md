# Change the database

This page is for developers who need a new table or column, or want to change one. It takes you from editing the schema, the file that describes the tables, to a migration that's safe to deploy.

A migration is a file that describes one change to the tables. [A merge](production.md#what-a-merge-does) applies it to the live database while the old API, the server behind the app, is still running. So the old code has to work with the new tables ([ADR-0006](../adr/0006-hosting-on-render-with-migrations-from-github-actions.md)).

You need local Supabase, the database on your computer, running (`pnpm db:start`).

## Make the migration

1. Change `apps/api/prisma/schema.prisma`.
2. Create the migration. This writes the file without applying your change:

   ```sh
   pnpm --filter @rota-ready/api db:migration --name <name>
   ```

3. Wrap what Prisma wrote in a transaction, so that it applies completely or not at all. The timeout stops a blocked migration from holding up the app:

   ```sql
   BEGIN;
   SET LOCAL lock_timeout = '5s';
   -- the statements Prisma generated
   COMMIT;
   ```

4. Don't add comments of your own to the file, apart from a [rule you mean to break](#add-first-remove-later). Put your reasons in the pull request (PR).
5. Apply it to your local database:

   ```sh
   pnpm db:migrate
   ```

## Check it

```sh
pnpm db:check-migrations
pnpm lint:migrations
pnpm in-turn pnpm test:migrations
```

- `db:check-migrations` fails when the migrations don't produce exactly `schema.prisma`.
- `lint:migrations` checks each new migration for the wrapper, and for some statements that would break the running API or lock a busy table. It [lets index creation through](../../.squawk.toml), which locks the table while it runs.
- `test:migrations` runs `main`'s API tests against your migrations.

CI, the checks GitHub runs on a PR, [runs them too](ci.md#the-jobs).

## Add first, remove later

Add the new table or column in one deploy, and remove the old one in a later deploy.

Prisma reads every column that `schema.prisma` declares, so dropping a column takes two PRs:

1. Stop the code using the column, and remove it from `schema.prisma` with no migration. `db:check-migrations` lists it as waiting to be dropped, and passes.
2. Once that is live, create the migration that drops it.

`lint:migrations` refuses the drop, as it does other risky statements. When you mean to break a rule, put `-- squawk-ignore <rule>` on the line above that one statement. Squawk is the tool that reads the SQL. In the PR description, link the earlier, deployed PR that stopped the code using the column.

## Good to know

- `schema.prisma` doesn't show `CHECK` constraints, which are rules on what a column may hold. Before you say what a column allows, search `apps/api/prisma/migrations` for the table's `CONSTRAINT`s.
- Never edit a migration that's already on `main`. Add a new one.
- If a migration you've already applied has changed, run `pnpm db:reset`. It wipes your local database, Users and logins included, and applies the migrations again.
