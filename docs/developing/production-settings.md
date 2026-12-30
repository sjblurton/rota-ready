# Production settings

This page is for whoever looks after the live Rota Ready. Look up each secret, variable and dashboard setting it relies on, and what goes wrong without it.

Secret values stay in GitHub and Render, never in the repo. [`.env.example`](../../.env.example) describes each setting the app reads.

## GitHub

In the `production` environment, used by the [deploy job](production.md#what-a-merge-does):

| Name | What it is |
| --- | --- |
| `DATABASE_URL` | Secret. The address of Supabase's session pooler, which passes connections on to the database (port 5432), for migrations |
| `RENDER_API_DEPLOY_HOOK`, `RENDER_WEB_DEPLOY_HOOK` | Secrets. The address that starts a deploy of `rota-ready-api` and of `rota-ready` |
| `RENDER_API_KEY` | Secret. Lets the job wait for each deploy to go live |
| `RENDER_API_SERVICE_ID`, `RENDER_WEB_SERVICE_ID` | Variables. The `srv-…` ID of each service |

On the whole repository, for CI's [key screens](../testing-and-ci.md#key-screens):

| Name | What it is |
| --- | --- |
| `SCREENS_PUSH_TOKEN` | Secret. A token for this repository only, with Contents read and write, that commits changed screens to PR branches |
| `SCREENS_PUSH_TOKEN_EXPIRES` | Variable. The token's expiry date, `YYYY-MM-DD`. CI warns from 14 days before |

To make or renew the token, run `bash .github/scripts/screens-token-wizard.sh`.

## Render: `rota-ready-api`

The API won't start without these.

| Name | What it is |
| --- | --- |
| `DATABASE_URL` | The same connection string as GitHub's |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co`. The API checks sign-ins against it |
| `STAFF_LINK_KEY` | 32 random bytes in base64 (`openssl rand -base64 32`) that encrypt stored Staff Links. If you lose it, you must regenerate every Staff Link ([ADR-0002](../adr/0002-staff-link-tokens-hashed-and-encrypted.md)) |
| `SMTP_URL` | How to reach Resend, which sends the emails: `smtps://resend:<api-key>@smtp.resend.com:2465`. Use port 2465, because Render's free plan blocks 25, 465 and 587, and emails show as Failed |
| `EMAIL_FROM` | Who the app's emails come from |
| `WEB_URL` | `https://rotaready.dev`, the start of the links in emails |

These are optional. Draft with AI needs the first two, and a Venue on Preview ([ADR-0015](../adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md)).

| Name | What it is |
| --- | --- |
| `ANTHROPIC_API_KEY` | A Claude API key. Without it Draft with AI is off. Set a monthly spend limit on it |
| `DRAFT_ENABLED` | Draft with AI is off unless this is `true`. Keep it unset in production |
| `DRAFT_MODEL` | The Claude model. Defaults to `claude-sonnet-5-5` |
| `DRAFT_PER_MONTH` | Drafts a Venue can start in a calendar month. Defaults to `20`. Retrying a stopped or failed draft doesn't count |
| `DRAFT_PER_10_MINUTES` | Drafts a User can start in 10 minutes, retries included. Defaults to `5`, and the count resets when the API restarts |
| `OPERATOR_EMAILS` | Emails, separated by commas, that can open `/operator` and are told about new errors ([ADR-0022](../adr/0022-usage-and-errors-recorded-in-our-own-postgres.md)). Unset, there is no Operator |

## Render: `rota-ready`

Both are built into the web app, and are safe for browsers to see.

| Name | What it is |
| --- | --- |
| `VITE_SUPABASE_URL` | The same address as `SUPABASE_URL` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase's publishable key, `sb_publishable_…` |

## Production auth and email settings

These are set in the Supabase and Render dashboards, which the repo can't show. Update this table when you change one.

The Supabase project has the Data API and **Automatically expose new tables** turned off. It signs tokens with asymmetric (ES256) keys.

| Setting | Value | What it means |
| --- | --- | --- |
| Email confirmation (Supabase: Authentication → Sign In / Providers → Email → Confirm email) | Off until you [turn it on](account-emails.md#turn-on-email-confirmation) | While off, a new User is logged in straight away and anyone can register any address |
| Phone confirmation (same place → Phone → Confirm phone) | Not checked | Sign-up only stops revealing that an account exists when this and email confirmation are both on ([#38](https://github.com/sjblurton/rota-ready/issues/38)) |
| Sign-in email sender (Supabase: Authentication → Emails → SMTP Settings) | Supabase's built-in sender until you turn on confirmation, then Resend | The built-in sender only reaches the project's team members, and only a few times an hour |
| App email sender (`EMAIL_FROM`) | Resend's test sender, `Rota Ready <onboarding@resend.dev>` | It only delivers to the Resend account's own address. Anything else shows as Failed |
| Password reset email (Supabase: Authentication → Emails → Templates → Reset Password) | Supabase's wording until you [turn on password reset](account-emails.md#turn-on-password-reset) | With Supabase's wording, the link logs the person in without asking for a new password |
| Site URL (Supabase: Authentication → URL Configuration) | `https://rotaready.dev` | Where links in Supabase's emails point |
| Redirect URLs (same place) | `https://rotaready.dev/**` and `https://rota-ready.onrender.com/**`, added when you [turn on email confirmation](account-emails.md#turn-on-email-confirmation) | The addresses an emailed link may send someone back to |

The app emails Staff Members only for a Venue on Pro or Preview. Nobody can choose a plan in the app yet.
