# The public demo signs visitors in anonymously and gives each a copy of one Venue

Status: proposed (#694). Facts about Supabase and Render were read on 2026-12-29.

"Try the demo" opens a full restaurant in one click, with no sign-up. Each visitor is the Owner of their own copy of The Red Lion, which is deleted after a day.

## What the app does today

- The web app gets a token from Supabase Auth. The API checks it (`lib/auth.ts`), and `PUT /api/me` creates the User with the token's ID and email.
- `POST /api/venues` gives any User with no Venue a Free Venue with one Department, and makes them its Owner. A User belongs to at most one Venue.
- No route deletes a Venue. Only the dev seed and the failed-build cleanup do, by deleting removed Shifts and then the Venue, which cascades to the rest.
- Free stops at 15 Staff Members and has no Managers. The demo Venue is on Preview, as The Red Lion is in the dev seed, so Publish and Send Updates email staff, and Draft with AI works if `DRAFT_ENABLED` is `true`.
- The ready-made Venue (#693) takes a median of 12.7 s to build on a laptop. It has never been timed on Render's free plan. The Owner decided on 2026-12-21 to build it once and copy its rows for each visitor.

## Sign-in: Supabase anonymous sign-ins

The browser calls `signInAnonymously()`. [Anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous) creates a real user in `auth.users` with a normal token. It carries `is_anonymous: true` and an empty `email` claim ([Auth server source](https://github.com/supabase/auth/blob/master/internal/tokens/service.go)). Our `identify()` accepts an empty string, so the existing guards and Venue scoping (ADR-0001) apply unchanged. The session stays in the browser, so coming back opens the same demo.

- Cost: [anonymous sign-ins are on the Free plan](https://supabase.com/pricing). Supabase's [monthly active users](https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users) page counts every user who signs in and doesn't exempt anonymous ones, so assume each visitor counts towards the 50,000.
- Rate limit: [30 anonymous sign-ins an hour from one IP address](https://supabase.com/docs/guides/auth/rate-limits), adjustable in the dashboard.
- Clean-up: Supabase never deletes anonymous users. We have to.

What can go wrong:

- The setting applies to the whole project. The publishable key is public, so anyone can create an anonymous login without our button. **The API must read `is_anonymous` and refuse such a login everything a real Owner can do outside its demo**, starting with `POST /api/venues`. Without that, a visitor whose demo had ended would be offered "Set up your Venue".
- Offices and pubs share an IP address, so many people behind one could reach the limit.
- Clearing the browser's data loses the demo. It is deleted on schedule anyway.

## The copy

- The API builds a template with the existing builder, owned by a User that has no login, so nobody can sign in to it. Each build records its owner before it starts, so a build cut off by a restart can be found and removed.
- The template is rebuilt when it was built before today, so "last Week" and "this Week" stay true. The API starts that build in the background when it starts, which on the free plan is each time it wakes.
- A demo start copies the template's rows with new IDs and new Staff Link tokens, in one transaction. Nothing is half copied. Rota History and usage records are not copied.
- A test fails when a table that belongs to a Venue is neither copied nor listed as skipped.
- The demo leaves next Week empty, as #694 asks. The Red Lion publishes it, so the template needs that option.

## Keeping visitors apart, and safe deletion

A visitor is an ordinary Owner of their own Venue, so another demo or a real Venue answers 404 to them.

A new `demos` table records the Venue, the User, when it started and when it expires. Only the copy writes it, in the same transaction, and nothing can add an existing Venue to it. Clean-up deletes a Venue only when `demos` lists it, it has expired and its only member is the User in that row. It deletes a login only with `is_anonymous IS TRUE` in the same statement. Rows stay after deletion, with no personal details, so the Operator page can count demos.

While a demo exists the app sends none of its email, does not offer Draft with AI (until #696) and records no usage.

## Deleting old demos on free hosting

An expired demo is refused at once. Its Venue, contents and login are deleted when the next demo starts or the API wakes, a few at a time, as ADR-0022 does for old records. The login is deleted with SQL on `auth.users`, which [Supabase's own clean-up example](https://supabase.com/docs/guides/auth/auth-anonymous#clean-up-anonymous-users) does. This needs no new secret. Anonymous logins more than a day old with no demo go in the same pass.

The cost: with no visitors and no wake-up, an expired demo stays in the database, unreachable, until someone arrives.

## Limits

| Limit | Value |
| --- | --- |
| Live demos per visitor (per login) | 1 |
| Fresh starts per login in 24 hours, Start again included | 10 |
| Live demos in total | 100 |
| Anonymous sign-ins per IP address an hour (Supabase) | 30 |

At 100, a new start deletes the oldest demo that is more than two hours old, so that visitor loses it before their day is up. If none is that old, the new visitor is told the demo is full and to try later. A loop that signs in and starts a demo straight away gets at most 90 from one address in two hours, which leaves room for others. Someone who collects logins first, or uses several addresses, can fill all 100. The counts are checked under one database lock, so two starts cannot both take the last place.

A copy of The Red Lion holds about 580 Shifts and is estimated at under 1 MB, so 100 stay far below the [500 MB quota](https://supabase.com/docs/guides/platform/database-size), past which Supabase can answer 402 for the whole project.

The Operator starts a demo from `/operator`. The request carries the Operator's token, which lifts our limits but not Supabase's. The demo's login replaces theirs in that browser, because a User has one Venue.

## While the demo is prepared

Render's free API [sleeps after 15 minutes and takes about a minute to wake](https://render.com/docs/free). With a template build on top, one request could pass the web app's 90 second limit. So the start request answers "preparing" while the template builds, and the web app asks again every few seconds under a "Preparing your demo" message. The landing page also calls the health check when it opens, to start the wake-up early. It does not keep calling.

## Signing up properly

Sign up in the demo's bar signs the demo out and opens the ordinary form. The new User starts with an empty Venue. The demo's invented staff are not carried over, and the abandoned demo expires as usual. A visitor who already has an account leaves the demo the same way before logging in.

## Considered options

- **The API creates a throwaway email login for each visitor**, with Supabase's admin API. No project-wide setting, and every demo passes through our limits. But Render would hold a secret key with full control over every login, the logins look like real ones, so we would need our own flag, and Supabase's per-address limit on anonymous sign-ins would not apply.
- **The API issues its own demo token**, with no Supabase login. Nothing to clean up in `auth.users`. But `identify()` would gain a second way to sign in, with our own signing key, expiry and session storage, and a mistake there could let someone act as any User.
- **One shared demo Venue**: visitors would see each other's changes. Rejected by #694.
- **Building a Venue for each visitor**: too slow for one click (2026-12-21).
- **Delete on a schedule with [Supabase Cron](https://supabase.com/docs/guides/cron)**: demos would go on time with no visitors. The deletion rules would then live in SQL inside the database, apart from the app's code and tests. A GitHub Actions schedule would need a secret and wake the API every time.
- **CAPTCHA**: [Supabase supports it](https://supabase.com/docs/guides/auth/auth-captcha), but it also covers sign-up, log-in and password reset, which would all have to send a token. Add it if the limits are abused.

## Settings in production

None changes until the demo is switched on. The Owner then sets:

- Supabase, Authentication, Sign In / Providers: turn on **Allow anonymous sign-ins**. Leave the anonymous rate limit at 30.
- Render, `rota-ready-api`: add `DEMO_ENABLED=true`. The limits have defaults in code, so their variables are optional. `render.yaml` changes nothing, because the services are set by hand.

Nothing here needs a paid plan or a new secret.
