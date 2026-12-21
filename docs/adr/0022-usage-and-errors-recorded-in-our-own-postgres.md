# Usage and errors are recorded in our own Postgres, and only the Operator reads them

Decided in the frontend logging grilling on 2026-12-13.

Rota Ready had no way to see how Owners use it, or the errors they hit. The API logged to standard output with pino, which Render's free plan keeps only briefly, and the web app recorded nothing. A crash in someone's browser, or a Staff Link page that failed to load, never reached anyone.

## The decision

1. **Our own tables, no third party.** Usage events and errors go to two tables in the app's Postgres, through API endpoints. No Sentry, no PostHog, no analytics script.
2. **A usage event is a page view or a named event.** Page views record the screen as its route pattern, with IDs stripped (`/venues/:venueId/rota`). Named events come from one closed list in `packages/shared`, each with its own Zod schema, so free text can't be logged by accident. Every event records the Venue, the User, the Plan and the time, and never names, emails, Shift details or anything typed (ADR-0012's privacy rule).
3. **Errors are crashes, 5xx responses and network failures,** from the browser, plus the API's own 5xx errors. A 4xx is recorded only when its code isn't one the route's endpoint contract lists (ADR-0020). Errors are grouped by message and screen, with a count, first seen and last seen.
4. **The API maps browser stack traces when it saves them.** Vite builds with source maps, and each error carries the app version (the git commit). The API fetches the matching `.map` file from the web app's own URL only, caches it, and stores the readable stack, using `@jridgewell/trace-mapping`. Serving the maps publicly is fine because the repository is public. Stacks are capped in size.
5. **Signed-in Users and Staff Link pages send them; anonymous pages don't.** Staff Link records carry the Venue only, never the token or the Staff Member. The endpoint that accepts them without a login is rate limited.
6. **Kept for 90 days, deleted by the API as it writes.** Each save also deletes a small batch of rows older than 90 days. An error group goes once it has been quiet for 90 days, unless the Operator has muted it: a muted group is kept, and only its old occurrences go. The 90 days is one setting in `packages/shared`. Nothing runs on a schedule (Render's free plan has no cron).
7. **The Operator reads them on one page,** `/operator`: errors, usage and Venues. The page is read-only except for one action: the Operator can mute an error group, and unmute it. A muted group moves to a separate Muted list, and its count and last seen time keep going up. The mute is a `muted_at` time on the group, so it survives clean-up and can be checked before anything is sent about the group. The Operator is whoever's email is in `OPERATOR_EMAILS`. Every Operator route returns 404 to anyone else, as cross-Venue routes do (ADR-0001).
8. **The Operator is emailed the first time an error group appears.** Every address in `OPERATOR_EMAILS` gets one email (nothing is sent when it is empty). It says whether the error came from the browser or the API, its message, screen, time and app version, and links to `/operator`; it holds no names, email addresses, Venue details or Staff Link tokens. A group is new when its save is the one that creates it, so two saves at the same moment send one email, and a muted group already exists, so it never sends. The email is sent after the response and after the save commits: a failure is logged, never recorded as an error, and never delays the person who hit it. At most five go out in an hour, counted in the API's memory (a restart resets it), and the fifth says more new errors may be waiting. Messages are grouped after changing values are replaced (IDs, dates, long numbers, build file hashes), so the same error doesn't become a new group, and a new email, each time.
9. **Owners are told,** on a privacy page linked from the footer and the sign-up form. It lists the named events from the same closed list, so it can't drift.

## Considered options

- **Hosted services (Sentry for errors, PostHog for usage), on free tiers**: grouping, alerts and replay out of the box. But two outside services would hold Owners' data, which needs a cookie and privacy notice, and free-tier limits need watching. Rejected for a proof of concept with a handful of Venues.
- **Sentry for errors, our own table for usage**: worth reconsidering if errors outgrow simple grouping.
- **Mapping stacks when the Operator opens an error**: breaks once the deploy that produced the error is replaced, and grouping would use minified positions that change every deploy. Rejected.
- **An `is_operator` column, or a separate password**: a migration and production SQL to set it, or a second secret. Rejected for one Operator.
- **A nightly GitHub Action to delete old rows**: needs a secret and wakes the sleeping API every night. Rejected.
