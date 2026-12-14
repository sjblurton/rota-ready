# Local Supabase and production

How local and hosted Supabase differ, how `main` deploys, and the settings that live outside the repo. The [README](../README.md) has the commands.

## Local and hosted Supabase

`pnpm dev` runs on the local Supabase stack in Docker: the API's Postgres, Supabase Auth for sign-up and log-in, and the Mailpit inbox for email. The hosted Supabase project is only for the deployed app. Its values live in Render (see [Production](#production)), never in `.env`. A fresh clone needs no hosted credentials, because `.env.example` holds the Supabase CLI's public local defaults.

Vite reads a `.env.production` only for `pnpm build`, never for `pnpm dev`. The `sign-up-and-venue` journey fails if the browser calls any `*.supabase.co` host.

## Production

**Live:** https://rota-ready.onrender.com. **API docs:** [Scalar at `/api/docs`](https://rota-ready.onrender.com/api/docs), from the OpenAPI 3.1 document at [`/api/openapi.json`](https://rota-ready.onrender.com/api/openapi.json) (ADR-0020). Only the endpoints converted to contracts are listed so far.

The API sleeps after 15 minutes without traffic, so the first request after a quiet spell takes about a minute. While the API wakes, the web app shows "This is taking longer than usual" after 5 seconds. It waits up to 90 seconds before it says it can't reach the API. The web app behaves the same on any Plan and in dev, and never calls the API just to keep it awake.

Merging to `main` runs CI, then the `deploy` job ([ADR-0006](adr/0006-hosting-on-render-with-migrations-from-github-actions.md)):

1. It applies the Prisma migrations to the production database.
2. It deploys the API at that exact commit and waits until it's live.
3. It does the same for the web app.

The job fails if a Render deploy fails. Each layer goes live before the one above it. So every migration must work with the API that's already running, and every API change must work with the web app that's already running. Both Render services track `main`.

The Supabase project has the Data API and "Automatically expose new tables" turned off, and uses asymmetric (ES256) JWT signing keys. Supabase has no setting that turns RLS on for tables created by migrations, so the security baseline migration's event trigger does it.

### Secrets and variables

Secrets live in the hosts' secret stores, never in the repo.

| Where | Name | What it is |
| --- | --- | --- |
| GitHub `production` environment | `DATABASE_URL` | Supabase session pooler connection string (port 5432), used for migrations |
| GitHub `production` environment | `RENDER_API_DEPLOY_HOOK` | Deploy hook URL of the `rota-ready-api` service |
| GitHub `production` environment | `RENDER_WEB_DEPLOY_HOOK` | Deploy hook URL of the `rota-ready` static site |
| GitHub `production` environment | `RENDER_API_KEY` | Render API key with read access to deploys, used to wait for each deploy to go live |
| GitHub `production` environment (variable, not secret) | `RENDER_API_SERVICE_ID`, `RENDER_WEB_SERVICE_ID` | The `srv-…` IDs of `rota-ready-api` and `rota-ready` |
| GitHub repository Actions secret | `SCREENS_PUSH_TOKEN` | Fine-grained personal access token, this repository only, Contents read and write, that commits changed key screens to PR branches ([Key screens](testing-and-ci.md#key-screens)). Make or renew it with `bash .github/scripts/screens-token-wizard.sh` |
| GitHub repository Actions variable | `SCREENS_PUSH_TOKEN_EXPIRES` | That token's expiry date (`YYYY-MM-DD`). CI warns from 14 days before |
| Render `rota-ready-api` | `DATABASE_URL` | Same session pooler connection string |
| Render `rota-ready-api` | `SUPABASE_URL` | `https://<project-ref>.supabase.co`. The API checks tokens against its JWKS |
| Render `rota-ready-api` | `STAFF_LINK_KEY` | 32 random bytes, base64 (`openssl rand -base64 32`), that encrypt stored Staff Link tokens ([ADR-0002](adr/0002-staff-link-tokens-hashed-and-encrypted.md)). The API won't start without it, and losing it means regenerating every Staff Link |
| Render `rota-ready` | `VITE_SUPABASE_URL` | Same Supabase URL, built into the web app |
| Render `rota-ready` | `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (`sb_publishable_…`), safe to ship to browsers |
| Render `rota-ready-api` | `SMTP_URL` | Resend's SMTP endpoint with the API key as the password: `smtps://resend:<api-key>@smtp.resend.com:2465`. Use port 2465, because Render's free plan blocks outbound 25, 465 and 587, so sends on those ports time out and show as Failed |
| Render `rota-ready-api` | `EMAIL_FROM` | `Rota Ready <onboarding@resend.dev>`, Resend's test sender, until a domain is verified in Resend. It only delivers to the Resend account's own address, so emails to anyone else show as Failed |
| Render `rota-ready-api` | `WEB_URL` | `https://rota-ready.onrender.com`, the base of the Staff Links in emails |
| Render `rota-ready-api` | `ANTHROPIC_API_KEY` | Optional. A Claude Console API key for Ask about this week ([ADR-0012](adr/0012-ask-about-this-week-streams-over-sse-from-an-injected-model.md)). Without it the feature is off for every Venue. Set a monthly spend limit in the Console |
| Render `rota-ready-api` | `DRAFT_ENABLED`, `DRAFT_MODEL` | Optional. Draft with AI is off unless `DRAFT_ENABLED` is `true`, and it also needs `ANTHROPIC_API_KEY` and a Preview Venue. Keep it unset in production. `DRAFT_MODEL` defaults to `claude-sonnet-5-5` ([ADR-0015](adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md)) |
| Render `rota-ready-api` | `DRAFT_PER_MONTH`, `DRAFT_PER_10_MINUTES` | Optional. How many drafts a Venue may start in a calendar month (in its time zone), and a User in a rolling 10 minutes. Default to `20` and `5`. A Retry that carries on a stopped or failed draft does not use a monthly draft but counts towards the 10 minutes. The 10-minute count is held in memory, so it resets on each deploy ([ADR-0015](adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md)) |
| Render `rota-ready-api` | `OPERATOR_EMAILS` | Optional. Comma-separated emails of the Operator, who can open `/operator` ([ADR-0022](adr/0022-usage-and-errors-recorded-in-our-own-postgres.md)). Unset, nobody is the Operator. Email confirmation is off in production, so sign up with the address before you set it: nobody else can then register it |
| Render `rota-ready-api` | `ASK_MODEL`, `ASK_MAX_TOKENS` | Optional. Default to `claude-haiku-5-5` and `400` |
| Render `rota-ready-api` | `ASK_QUESTIONS_PER_10_MINUTES`, `ASK_QUESTIONS_PER_DAY` | Optional. Each User's limit on questions, in a rolling 10 minutes and 24 hours. Default to `10` and `50`. Held in memory, so they reset on each deploy |

### Production auth and email settings

Rota Ready is a free proof of concept, with no paid Supabase plan, no domain and no paid email service. These settings live in the Supabase and Render dashboards, where no agent can see them, so keep this table current when one changes. A change that only works with one of these settings changed, or with a paid service added, needs the project owner's approval first.

| Setting | Value | What it means |
| --- | --- | --- |
| Email confirmation (Supabase: Authentication → Sign In / Providers → Email → Confirm email) | Off | A new User is logged in straight away, with no email. Signing up with an email that already belongs to a User shows an error, which reveals that the User exists (#38) |
| Phone confirmation (Supabase: Authentication → Sign In / Providers → Phone → Confirm phone) | Not checked | Measured locally (#38): Supabase only stops revealing existing Users at sign-up when this and email confirmation are both on, even with SMS off. Locally it's `[auth.sms] enable_confirmations` in `supabase/config.toml` |
| Auth email sender (Supabase: Authentication → Emails → SMTP Settings) | Supabase's built-in sender | As far as we know, it only reaches the project's team members and is rate-limited, so Supabase's own emails, such as sign-up confirmation, can't reach real Users. A real sender needs a verified domain |
| App email sender (Render `rota-ready-api`: `SMTP_URL`, `EMAIL_FROM`) | Resend's test sender, `onboarding@resend.dev` | Only Pro Venues send emails (#134), and no Venue can become Pro yet. Pro's Publish and Send Updates emails would only reach the Resend account's own address (see `EMAIL_FROM` above) |
| Site URL (Supabase: Authentication → URL Configuration) | `https://rota-ready.onrender.com` | Where links in Supabase's auth emails point |
