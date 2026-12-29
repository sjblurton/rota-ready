# The public demo signs visitors in anonymously and gives each a copy of one Venue

Status: proposed (#694). Facts about Supabase and Render were read on 2026-12-29.

"Try the demo" opens a full restaurant in one click, with no sign-up. Each visitor is the Owner of their own copy of The Red Lion, which is deleted after a day.

## What the app does today

- The web app gets a token from Supabase Auth. The API checks it (`lib/auth.ts`), and `PUT /api/me` creates the User with the token's ID and email.
- `POST /api/venues` gives any User with no Venue a Free Venue with one Department, and makes them its Owner. A User belongs to at most one Venue.
- No route deletes a Venue. Only the dev seed and the failed-build cleanup do.
- Free stops at 15 Staff Members and has no Managers. The demo Venue is on Preview, as The Red Lion is in the dev seed, so Publish and Send Updates email staff, and Draft with AI works if `DRAFT_ENABLED` is `true`.
- The ready-made Venue (#693) takes a median of 12.7 s to build on a laptop. It has never been timed on Render's free plan. The Owner decided on 2026-12-21 to build it once and copy its rows for each visitor.

## Sign-in: Supabase anonymous sign-ins

The browser calls `signInAnonymously()`. [Anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous) creates a real user in `auth.users` with a normal token. It carries `is_anonymous: true` and an empty `email` claim ([Auth server source](https://github.com/supabase/auth/blob/master/internal/tokens/service.go)). Venue scoping (ADR-0001) applies unchanged. The session stays in the browser, so coming back opens the same demo.

- Cost: [anonymous sign-ins are on the Free plan](https://supabase.com/pricing). Supabase's [monthly active users](https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users) page counts every user who signs in and doesn't exempt anonymous ones, so assume each visitor counts towards the 50,000.
- Rate limit: [30 anonymous sign-ins an hour from one IP address](https://supabase.com/docs/guides/auth/rate-limits), adjustable in the dashboard.
- Clean-up: Supabase never deletes anonymous users. We have to.

What changes in the app:

- `identify()` also returns `is_anonymous`, and `POST /api/venues` refuses such a login.
- `currentUserSchema` requires an email address, so `PUT /api/me` would answer 500. It also accepts an empty string, which keeps the type the running web app reads.

What can go wrong:

- The setting applies to the whole project. The publishable key is public, so anyone can create an anonymous login without our button. **The API must read `is_anonymous` and refuse such a login everything a real Owner can do outside its demo**.
- Offices and pubs share an IP address, so many people behind one could reach the limit.

## The copy

- The API builds a template with the existing builder, owned by a User that has no login, so nobody can sign in to it. Each build records its owner in a `demo_templates` row before it starts.
- The template is built only when the landing page or a demo start asks and today's is missing. Building at every wake-up would make a real Owner share the free CPU with it.
- One database connection holds an advisory lock for the whole build, so two API processes in a deploy cannot both build. Only the lock's holder removes unfinished builds. A process that dies releases it.
- A failed build removes its Venue. Starts then copy an earlier ready template from the same Week. With none, the start answers 503 with an error code, because an older Week would show the wrong "this Week". A later request retries, at least a minute after the failure. The web app gives up after three minutes and offers Try again.
- A demo start copies the template's rows with new IDs and new Staff Link tokens, in one transaction, with bulk inserts and a 30 s timeout (Prisma's default is 5 s). Rota History and usage records are not copied.
- A ready template is never edited. The copy locks its row `FOR SHARE`, and removing an old template needs that lock exclusively.
- A test fails when a table that belongs to a Venue is neither copied nor listed as skipped.
- The demo leaves next Week empty, as #694 asks. The Red Lion publishes it, so the template needs that option.

## Keeping visitors apart, and safe deletion

A visitor is an ordinary Owner of their own Venue, so another demo or a real Venue answers 404 to them.

A new `demos` table records the Venue, the User, when it started and when it expires. Only a demo start writes it, and the only Venue it can record is the copy it has just made. Clean-up deletes a Venue only when `demos` lists it, it has expired and its only member is the User in that row. It deletes a login only with `is_anonymous IS TRUE` and no unexpired or reserved `demos` row naming that User, in the same statement. Rows stay after deletion, with no personal details, so the Operator page can count demos.

While a demo exists the app sends none of its email, does not offer Draft with AI (until #696) and records no usage, Staff Link page views included.

## Deleting old demos on free hosting

An expired demo is refused at once, to its Owner, its Staff Links and its staff app routes, which use a token or an ID and no login. Its Venue, contents and login are deleted when the next demo starts or the API wakes, a few at a time and outside the copy's transaction, as ADR-0022 does for old records. The same pass deletes our own `users` row for demo Users, template owners and day-old logins with no demo. The login is deleted with SQL on `auth.users`, which [Supabase's own clean-up example](https://supabase.com/docs/guides/auth/auth-anonymous#clean-up-anonymous-users) does. This needs no new secret.

The cost: with no visitors and no wake-up, an expired demo stays in the database, unreachable, until someone arrives.

## Limits

| Limit | Value |
| --- | --- |
| Live demos per visitor (per login) | 1 |
| Fresh starts per login in 24 hours, Start again included | 10 |
| Live demos in total | 100 |
| Anonymous sign-ins per IP address an hour (Supabase) | 30 |

At 100, a new start deletes the oldest demo that is more than two hours old, so that visitor loses it before their day is up. If none is that old, the new visitor is told the demo is full and to try later. A loop that signs in and starts a demo straight away gets at most 90 from one address in two hours, which leaves room for others. Someone who collects logins first, or uses several addresses, can fill all 100. A short transaction under one database lock checks the counts and reserves the new `demos` row, so two starts cannot both take the last place. A reservation with no Venue lapses after a few minutes. A refused Start again keeps the current demo. An accepted one expires and deletes it only in the copy's transaction, so a failed copy leaves it.

A copy of The Red Lion holds about 580 Shifts and is estimated at under 1 MB, so 100 stay far below the [500 MB quota](https://supabase.com/docs/guides/platform/database-size), past which Supabase can answer 402 for the whole project.

The Operator starts a demo from `/operator`. The request carries the new demo token as usual and the Operator's own token in a second header, and the API verifies both. The `demos` row records the exemption, so Start again keeps it and a full demo never replaces it. Supabase's limit still applies. The demo's login replaces the Operator's in that browser, because a User has one Venue.

## While the demo is prepared

Render's free API [sleeps after 15 minutes and takes about a minute to wake](https://render.com/docs/free). With a template build on top, one request could pass the web app's 90 second limit. So the start request answers "preparing" while the template builds, and the web app asks again every few seconds under a "Preparing your demo" message. The landing page asks for the template when it opens, which starts the wake-up early.

## When a demo ends or is refused

An anonymous session never goes to `/onboarding`. When its demo has ended, the web app signs it out and shows the landing page with "Your demo has ended". When a start is refused, the session stays, so the limits still count it, and the landing page says why.

## Signing up properly

Sign up in the demo's bar signs the demo out and opens the ordinary form. The new User starts with an empty Venue. The demo's invented staff are not carried over, and the abandoned demo expires as usual. A visitor who already has an account leaves the demo the same way before logging in.

## Considered options

- **The API creates a throwaway email login for each visitor.** No project-wide setting. But Render would hold a secret key with full control over every login, we would need our own flag to tell them from real ones, and Supabase's per-address limit would not apply.
- **The API issues its own demo token.** Nothing to clean up in `auth.users`. But a mistake in a second way to sign in could let someone act as any User.
- **One shared demo Venue, or a build for each visitor**: ruled out by #694 and by build time.
- **Delete on a schedule with [Supabase Cron](https://supabase.com/docs/guides/cron)**: demos would go on time with no visitors. The deletion rules would then live in SQL inside the database, apart from the app's code and tests.
- **CAPTCHA**: [Supabase supports it](https://supabase.com/docs/guides/auth/auth-captcha), but it also covers sign-up, log-in and password reset, which would all have to send a token. Add it if the limits are abused.

## Settings in production

None changes until the demo is switched on. The Owner then sets:

- Supabase, Authentication, Sign In / Providers: turn on **Allow anonymous sign-ins**. Leave the anonymous rate limit at 30.
- Render, `rota-ready-api`: add `DEMO_ENABLED=true`. The limits have defaults in code, so their variables are optional. `render.yaml` changes nothing, because the services are set by hand.

Nothing here needs a paid plan or a new secret.

## What each step must get right

- Step 1: with next Week empty, `seedDraftWeek` copies nothing into the Week after. Seed it directly or leave it empty on purpose.
- Step 1: the Operator page leaves out or labels `demo_templates` Venues.
- Step 2: a start checks and locks its own `auth.users` row.
- Step 3: clean-up skips a login that is starting.
- Step 3: a visitor whose login is gone still sees "Your demo has ended", from a small marker kept in the browser.
- Step 5: the Operator's second header goes on the API's log `redact` list in the same PR, with a test. It would be logged in plain text otherwise.
- Step 5: the Operator page leaves out or labels `demos` Venues too.
