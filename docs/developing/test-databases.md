# Test databases and ports

This page is for developers who run the tests or change how they're set up. It explains how test runs stay out of each other's way, and out of your dev data.

The tests make their own databases on the server in `DATABASE_URL`, locally the one `pnpm db:start` runs. Each gets your copy's migrations, the files that describe changes to the tables.

## API tests

Vitest, the test runner, runs test files side by side. It shares them between workers, processes that each run one file at a time. A run:

1. drops the databases of abandoned runs, over an hour old and unused
2. makes one template database and applies the migrations to it
3. copies the template for each worker, so two workers never share data
4. empties every table before each test
5. drops its databases at the end.

Each database is named after its run, so two copies of the repo can test at once.

Runs take turns to migrate, using a lock on the whole database server. One migration changes what the database roles may do, and running it for two new databases at once has failed. The API tests, the journey, the migration tests and the scripts that make their own databases take [this lock](../../apps/api/__test__/fresh-database.ts). `pnpm db:reset` and CI's own migrate step don't. If you write a script that migrates a new database, take it too.

The tests sign in with tokens signed by a key they generate. The app checks them with the same code as in production.

## The journey's database

The journey is the Playwright run that uses the app in a browser. Each run makes a database called `rota_ready_e2e_run_` plus the time and a random code, and drops it at the end. So the Venues and Staff Members it creates never reach your dev database. The `screens` and `screenshots` picture runs do the same, and a later run drops what a killed run left behind.

`e2e:dev-servers` is the exception: it uses your dev servers and database. Sign-ups from any run also stay in Supabase Auth's own tables in your local database. The API never reads those tables.

The run's database doesn't wait for the disk when it saves (`synchronous_commit = off`). Slow saves once made requests fail on CI, and the data is thrown away anyway.

## Ports

A port is the number a server listens on.

| Server | `pnpm dev` | `e2e:dev-servers` | `e2e`, `e2e:isolated`, `screens`, `screenshots` |
| --- | --- | --- | --- |
| Web app | `5173` | `5173` | Any free port |
| API | `3000` | `3000` | Any free port |
| Stand-in for Claude | Not started | `3001` | Any free port |
| Stand-in for gov.uk Bank Holidays | Not started | `3002` | Any free port |
| Local email inbox (Mailpit) | `54324` | `54324` | `54324` |

### Supabase's ports in CI

On GitHub's machines, something else sometimes held one of Supabase's usual ports, and Supabase couldn't start. So [CI's set-up step](../../.github/actions/install-and-start-supabase/action.yml) moves them: the API to `24321`, the database to `24322`, the inbox to `24324` and email sending (SMTP) to `24325`. Your machine keeps the usual ones. If you publish another Supabase port, move it there too.
