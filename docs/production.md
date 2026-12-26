# Local Supabase and production

How local and hosted Supabase differ, how `main` deploys, and the settings that live outside the repo. The [README](../README.md) has the commands.

## Local and hosted Supabase

`pnpm dev` runs on the local Supabase stack in Docker: the API's Postgres, Supabase Auth for sign-up and log-in, and the Mailpit inbox for email. The hosted Supabase project is only for the deployed app. Its values live in Render (see [Production](#production)), never in `.env`. A fresh clone needs no hosted credentials, because `.env.example` holds the Supabase CLI's public local defaults.

Vite reads a `.env.production` only for `pnpm build`, never for `pnpm dev`. The `sign-up-and-venue` journey fails if the browser calls any `*.supabase.co` host.

## Production

**Live:** https://rotaready.dev. Render's own address, https://rota-ready.onrender.com, serves the same site. **API docs:** [Scalar at `/api/docs`](https://rotaready.dev/api/docs), from the OpenAPI 3.1 document at [`/api/openapi.json`](https://rotaready.dev/api/openapi.json) (ADR-0020). Only the endpoints converted to contracts are listed so far.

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
| Render `rota-ready-api` | `WEB_URL` | `https://rotaready.dev`, the base of the Staff Links in emails |
| Render `rota-ready-api` | `ANTHROPIC_API_KEY` | Optional. A Claude Console API key for Draft with AI ([ADR-0015](adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md)). Without it the feature is off for every Venue. Set a monthly spend limit in the Console |
| Render `rota-ready-api` | `DRAFT_ENABLED`, `DRAFT_MODEL` | Optional. Draft with AI is off unless `DRAFT_ENABLED` is `true`, and it also needs `ANTHROPIC_API_KEY` and a Preview Venue. Keep it unset in production. `DRAFT_MODEL` defaults to `claude-sonnet-5-5` ([ADR-0015](adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md)) |
| Render `rota-ready-api` | `DRAFT_PER_MONTH`, `DRAFT_PER_10_MINUTES` | Optional. How many drafts a Venue may start in a calendar month (in its time zone), and a User in a rolling 10 minutes. Default to `20` and `5`. A Retry that carries on a stopped or failed draft does not use a monthly draft but counts towards the 10 minutes. The 10-minute count is held in memory, so it resets on each deploy ([ADR-0015](adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md)) |
| Render `rota-ready-api` | `OPERATOR_EMAILS` | Optional. Comma-separated emails of the Operator, who can open `/operator` ([ADR-0022](adr/0022-usage-and-errors-recorded-in-our-own-postgres.md)). Unset, nobody is the Operator. |

### Production auth and email settings

Rota Ready is a free proof of concept, with no paid Supabase plan and no paid email service. These settings live in the Supabase and Render dashboards, where no agent can see them, so keep this table current when one changes. A change that only works with one of these settings changed, or with a paid service added, needs the project owner's approval first.

| Setting | Value | What it means |
| --- | --- | --- |
| Email confirmation (Supabase: Authentication → Sign In / Providers → Email → Confirm email) | Off until [Turning on email confirmation](#turning-on-email-confirmation) is done, then On | Off: a new User is logged in straight away, with no email, and anyone can register any address. On: sign-up shows **Check your email**, and the emailed link signs the User in. Locally it's `[auth.email] enable_confirmations` in `supabase/config.toml`, already on. Signing up with an email that already belongs to a User still reveals that the User exists until phone confirmation is on too (#38) |
| Phone confirmation (Supabase: Authentication → Sign In / Providers → Phone → Confirm phone) | Not checked | Measured locally (#38): Supabase only stops revealing existing Users at sign-up when this and email confirmation are both on, even with SMS off. Locally it's `[auth.sms] enable_confirmations` in `supabase/config.toml` |
| Auth email sender (Supabase: Authentication → Emails → SMTP Settings) | Supabase's built-in sender until the steps below are done, then Resend | The built-in sender only reaches the project's team members and is rate-limited, so confirmation emails can't reach real Users. Resend sends from `noreply@rotaready.dev` once that domain is verified |
| App email sender (Render `rota-ready-api`: `SMTP_URL`, `EMAIL_FROM`) | Resend's test sender, `onboarding@resend.dev` | Only Pro Venues send emails (#134), and no Venue can become Pro yet. Pro's Publish and Send Updates emails would only reach the Resend account's own address (see `EMAIL_FROM` above) |
| Password reset email (Supabase: Authentication → Emails → Templates → Reset Password) | Supabase's own wording until [Turning on password reset](#turning-on-password-reset) is done | The repo's wording, in `supabase/templates/recovery.html`, links to our page with a one-time token after `#`, so a scanner that opens the link doesn't use it up. With Supabase's own wording, the link logs the person in and asks for no new password |
| Site URL (Supabase: Authentication → URL Configuration) | `https://rotaready.dev` | Where links in Supabase's auth emails point |

### Turning on email confirmation

The app is ready for confirmation: with it on, sign-up shows **Check your email**, the emailed link lands on `/confirm-email` and signs the User in, an expired or used link offers a new one, and logging in before confirming says to confirm first. Do these in order. Turning on **Confirm email** before step 3 locks every new User out, because Supabase's built-in sender can't reach them.

1. **Resend: add the domain.** In Resend, add `rotaready.dev` and keep the records it lists.
2. **Cloudflare: add Resend's DNS records.** Add each record Resend lists (SPF, DKIM and the return-path MX) to `rotaready.dev`'s DNS. Set every record to **DNS only**, not proxied: Cloudflare's proxy breaks mail records. Wait until Resend shows the domain as **Verified**.
3. **Supabase: send Auth email over Resend.** In Authentication → Emails → SMTP Settings, turn on custom SMTP with:
   - Sender email: `noreply@rotaready.dev`, sender name `Rota Ready`
   - Host: `smtp.resend.com`, port `465`
   - Username: `resend`, password: a Resend API key with sending access
4. **Supabase: allow the confirmation link's landing page.** In Authentication → URL Configuration, add `https://rotaready.dev/**` and `https://rota-ready.onrender.com/**` to Redirect URLs, because the site answers at both. The link lands on `/confirm-email` on the site the User signed up from. Without the entry for that site, Supabase sends them to the Site URL instead.
5. **Render: send the app's own email from the domain.** On `rota-ready-api`, set `EMAIL_FROM` to `Rota Ready <noreply@rotaready.dev>` and `SMTP_URL` to `smtps://resend:<api-key>@smtp.resend.com:2465`. Render uses port 2465 because its free plan blocks outbound 465.
6. **Supabase: switch Confirm email on.** In Authentication → Sign In / Providers → Email, turn on **Confirm email**, and update the settings table above.
7. **Check it.** Sign up with a real address, check the email arrives, follow the link and land on **Set up your Venue**.

Supabase limits its Auth emails (30 an hour on a custom SMTP sender by default, adjustable under Authentication → Rate Limits). A User who asks for more sees **Too many attempts**.

### Turning on password reset

Log in has **Forgot password?**, and the emailed link lands on `/reset-password` on the Site URL. The page says the same thing whether or not an email went out, so a missing setting shows as an email that never arrives. Do these in order, all before the PR that adds the page is merged. Nobody can ask for a reset from the app until then, so the new wording affects nobody early.

1. **Supabase: send Auth email over Resend**, steps 1 to 3 of [Turning on email confirmation](#turning-on-email-confirmation). The built-in sender only reaches the project's team members, and a new free project can't edit its templates without its own SMTP.
2. **Supabase: check the Site URL** is `https://rotaready.dev`, with no `/` on the end (Authentication → URL Configuration).
3. **Resend: leave click tracking off** for `rotaready.dev`. Tracking rewrites the link through Resend, which would then see the token.
4. **Supabase: use our wording.** In Authentication → Emails → Templates → Reset Password, set the subject to `Reset your Rota Ready password` and the body to the whole of [`supabase/templates/recovery.html`](../supabase/templates/recovery.html).
5. **Check it, once deployed.** Ask for a reset for your own address, open the link, choose a password and land on your Venue.

With Supabase's own wording instead, the link logs the person in without asking for a new password.

Asking again is limited by Supabase: one email a minute to an address, 30 requests in 5 minutes from one IP address, and the hourly email limit under Authentication → Rate Limits. A link works once, for as long as **Email OTP Expiration** says (1 hour by default).

Changing the password signs the User out everywhere else. Another device can carry on for up to an hour, until its access token runs out.
