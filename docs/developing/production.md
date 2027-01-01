# How production works

This page is for whoever looks after the live Rota Ready. It explains where the app runs and how a merge gets there.

## Where it runs

- **Live app:** https://rotaready.dev. Render's own address, https://rota-ready.onrender.com, serves the same site.
- **API documentation:** https://rotaready.dev/api/docs, made from the OpenAPI description at https://rotaready.dev/api/openapi.json.

Render hosts two services: `rota-ready-api`, the server, and `rota-ready`, the web app. Supabase provides the database and sign-in.

Both services were set up by hand in Render's dashboard, not from a Blueprint, Render's setup file. So editing [`render.yaml`](../../render.yaml) changes nothing on the live site.

Rota Ready is a free proof of concept, with no paid Supabase plan or email service. A change that needs a paid service, or a changed [dashboard setting](production-settings.md#production-auth-and-email-settings), needs the project owner to agree first.

## The first request can be slow

The API sleeps after 15 minutes without traffic. The next request then takes about a minute. After 5 seconds the web app says **This is taking longer than usual**. It waits up to 90 seconds before it says it can't reach the API.

## What a merge does

Merging to `main` runs the checks in CI. If they pass, the `deploy` job:

1. Applies the database migrations, the files that describe each change to the tables.
2. Deploys the API at that commit, and waits until it's live.
3. Does the same for the web app.

Deploys run one at a time. The job fails if Render reports a failed deploy, or if one isn't live within 20 minutes.

A merge that changes only documentation isn't deployed. CI compares `main` with the last commit that reached production, so code from an earlier failed deploy still goes out. A separate check, **Production deploy ran**, fails if code changed and nothing was deployed.

Each step finishes before the next starts. So every migration must work with the API that's already running, and every API change with the web app that's already running ([ADR-0006](../adr/0006-hosting-on-render-with-migrations-from-github-actions.md)).

## When a deploy gets stuck

A stuck deploy fails after about 19 minutes, and the live app keeps the old version of the code. Render's log for the API shows the start command, the line Render runs to start the API, then no `API listening` line, then `Port scan timeout reached, no open ports detected`.

The known cause is the API going to sleep part-way through a deploy. Render counts 15 minutes from the last outside request, and its own health checks, the requests it makes to see that the API is up, don't count. If that time runs out during a deploy, the new copy is stopped before it can answer. The deploy job now requests the API's health check while it waits, so this shouldn't happen.

If a deploy still gets stuck:

1. Open https://rota-ready-api.onrender.com/api/health. If the API was asleep, this wakes it. It may also let the waiting deploy finish.
2. In Render's log, look at the old copy's last health check. If it stopped about 15 minutes after the last outside request, it was sleep again. Check that the deploy job's request is reaching the API.
3. If the deploy has already failed, the next merge deploys the code that didn't go out, even if that merge only changes documentation.

Don't re-run the job on `main`, because it deploys to production.

## Local and hosted Supabase

[On your computer](run-it-yourself.md), Supabase runs in Docker and catches every email in a local inbox. The hosted Supabase project is only for the deployed app. Its values live in Render and in GitHub's `production` environment, never in `.env`.

Every table in the database has row level security, Postgres rules on who can read each row. With no rules added, it refuses direct access from a browser. A [migration](../../apps/api/prisma/migrations/20261117000000_security_baseline/migration.sql) turns it on for each new table.

## Related pages

- [Production settings](production-settings.md): every secret, variable and dashboard setting.
- [Turn on account emails](account-emails.md): email confirmation and password reset.
