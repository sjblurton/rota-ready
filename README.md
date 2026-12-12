# Rota Ready

**Weekly staff rotas for UK bars and restaurants.** Owners build the week, and staff confirm their shifts from a private link.

[![CI](https://github.com/sjblurton/rota-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/sjblurton/rota-ready/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live_demo-rota--ready.onrender.com-brightgreen)](https://rota-ready.onrender.com)
[![Projects board](https://img.shields.io/badge/board-Rota_Ready_MVP-blue)](https://github.com/users/sjblurton/projects/1)
[![Future work](https://img.shields.io/badge/board-future_work-blueviolet)](https://github.com/users/sjblurton/projects/2)
[![PRD](https://img.shields.io/badge/PRD-%231-informational)](https://github.com/sjblurton/rota-ready/issues/1)
[![Pro PRD](https://img.shields.io/badge/Pro_PRD-%23152-informational)](https://github.com/sjblurton/rota-ready/issues/152)
[![Ask PRD](https://img.shields.io/badge/Ask_PRD-%23159-informational)](https://github.com/sjblurton/rota-ready/issues/159)

## What it looks like

<p align="center">
  <img src="docs/images/rota-grid.webp" alt="The Owner's Rota grid for The Red Lion's Kitchen: this Week's Shifts by Staff Member and day, each with its response (Confirmed, Declined or No reply), a Changed and a Removed Shift, Today highlighted and Monday closed" width="860">
  <br>
  <em>The Owner builds and Publishes the Week, one Department at a time, and sees each Staff Member's answer</em>
</p>

<table>
  <tr>
    <td><img src="docs/images/staff-tab.webp" alt="The Staff tab: each Staff Member with their Roles by Department, their target and maximum weekly Hours, and the dates they're Unavailable" width="620"></td>
    <td><img src="docs/images/staff-link-phone.webp" alt="Sam's Staff Link on a phone: their upcoming Shifts, each with Confirm and Decline buttons" width="220"></td>
  </tr>
  <tr>
    <td align="center"><em>The Staff tab: Roles, Hours and Unavailable dates</em></td>
    <td align="center"><em>Sam confirms Shifts from their Staff Link</em></td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/settings-department-hours.webp" alt="A usual week in Settings: the Kitchen's Opening Hours for each weekday, closed on Mondays, and its Close-down Time" width="860">
  <br>
  <em>Each Department has its own Opening Hours and Close-down Time</em>
</p>

<p align="center">
  <img src="docs/images/landing-page.webp" alt="The Rota Ready landing page: the pitch with a Start free button, the Rota grid, How it works in three steps, and two plans, Free and Pro marked Coming soon" width="640">
  <br>
  <em>The landing page: Free today, Pro coming soon</em>
</p>

`pnpm screenshots` takes every one of these again from the real app: it seeds the busy Venue (see *Getting started*) into a database of its own, so the dev database is untouched, and saves each screen to `docs/images/` as WebP. Run it after a change to a screen shown here.

Built by an ex-chef who has been on the wrong end of a WhatsApp rota.

**Plans.** [The landing page](https://rota-ready.onrender.com) offers two:

- **Free**, the working app today: one Venue, up to 15 Staff Members who aren't archived, weekly Rotas, Publish, Send Updates and Copy Last Week, with Staff Members confirming or declining from their Staff Link. Rota Ready sends Staff Members nothing on Free: Publish and Send Updates list each Staff Member to tell, with a Copy link button and, for Send Updates, what changed.
- **Pro**, coming soon: Rota Ready emails each Staff Member their Staff Link and what changed, sends an email Reminder the day before each Shift, and allows unlimited Staff Members. Texts are optional, paid per text up to a monthly limit the Owner sets. More than one Venue and Managers come in a later version.

<p align="center">
  <img src="docs/images/send-updates.webp" alt="The Updates dialog on Free after Send Updates, listing a Staff Member with a changed and a removed Shift, and a Copy link button" width="420">
  <br>
  <em>On Free, Send Updates lists who to tell and what changed, with a Copy link for each</em>
</p>

**Ask about this week.** On a Venue on the Preview Plan, the Owner can ask a question about the Week on screen, such as "Who's working Friday night?" or "How many hours are on this week?", and the answer streams in from Claude as it's written. It only reads the Rota, never changes it, and answers only from the Shifts shown. The Owner can stop an answer partway and keep what's arrived, or ask again with Retry after an error. It's built as a worked example of a streaming AI interface: server-sent events over a POST, a model passed into the API so tests need no key, the model call cut off when the Owner stops or leaves, errors partway through with Retry, one screen-reader announcement per outcome instead of one per word, keyboard use with focus that always lands in the question box, and cost limits, including a per-User rate limit ([ADR-0012](docs/adr/0012-ask-about-this-week-streams-over-sse-from-an-injected-model.md), [PRD #159](https://github.com/sjblurton/rota-ready/issues/159)).

<p align="center">
  <img src="docs/images/ask-about-this-week.gif" alt="The Ask about this week panel under the Rota grid: the Owner asks how many hours in total there are this week, and the answer streams in: each Shift runs 09:00 to 17:00, which is 8 hours, there are 13 Shifts, so the total is 104 hours" width="800">
  <br>
  <em>Ask about this week: the answer streams in from Claude, using only the Shifts on the Rota</em>
</p>

This is a proof of concept, so nothing is for sale yet. Its only paid service is the Claude API behind Ask about this week, capped by a monthly spend limit. [The Pro PRD](https://github.com/sjblurton/rota-ready/issues/152) plans the paid version: what Pro includes, pricing and texts, Stripe, Twilio and Resend, what has to be in place first, and the break-even point. It came out of a [map of eight decisions](https://github.com/sjblurton/rota-ready/issues/140), including research into SMS, payment providers and running costs.

**Built AI-first, human-verified.** AI agents write the code from small, fully specified tickets. I check every change in the browser, review it, and only merge it when tests against a real database pass. [How it's built](#how-its-built) explains the workflow and what "verified" means here.

---

## How it's built

```mermaid
flowchart LR
    A[Domain model<br/>GLOSSARY.md + ADRs] --> B[PRD<br/>issue #1]
    B --> C[Vertical-slice issues<br/>each ends in a browser check]
    C --> D[Agent writes the code]
    D --> E[Human checks it in the browser<br/>and reviews the PR]
    E --> F[CI]
    F --> G[Merge]
```

### What "verified" means

- **Every PR has a "How I verified it" section**: browser steps a reviewer can repeat, plus the automated tests that cover the change.
- **Integration tests hit a real Postgres database.** No mocked ORM, and no transaction rollback hiding bugs that only show up when a transaction actually commits.
- **Nothing fakes the API.** No MSW or mocked API client in the web app. The only test doubles sit at outside boundaries (email outbox, clock, JWT signing key).
- **Cross-venue 404 tests.** For every venue-scoped route, a member of venue A asks for venue B's data and must get a 404.
- **A Playwright journey that grew with each slice.** The whole owner-and-staff journey runs in CI against the real stack.
- **Screenshots of every journey step.** CI attaches them to each PR as a `journey-screenshots` download, so a reviewer can see each screen without running the app. A "CI report" comment on the PR links them, with test coverage for every source file and for the files the PR changed, and the test files and journey files that run slowest against their run's median (a slow journey file only warns; a test file far over its median fails CI). Coverage is information only and never fails the build.

### Lessons from the first attempt

The first version had 100% test coverage and still had serious bugs, because the tests mocked out the parts where the bugs were. The worst one: a valid login was treated as permission to see _any_ venue's data. The mocks agreed with the code, so the tests passed.

This repo is set up so that bug can't hide:

- **Access is checked in one place.** Every venue route lives under `/api/venues/:venueId/...`, behind a single membership check that returns 404 to anyone who isn't a member ([ADR-0001](docs/adr/0001-venue-membership-and-404-scoping.md)).
- **Tests run the real code.** The API is built by a single `createApp()` factory that tests and production share, with no `NODE_ENV` switches. The database, clock, email and auth are passed into `createApp` as dependencies (ADR-0004), so tests use the same auth and membership checks as production.
- **The rule is enforced in review.** A cross-venue test is required for every venue route, and the PR template checks for it.

### Skills used

- [Matt Pocock's skills](https://github.com/mattpocock/skills): domain modelling, spec writing and ticket breakdown.
- The project's own [`scenario-tests`](.claude/skills/scenario-tests/SKILL.md) skill: `describe("when …")` scenarios, setup in `beforeEach`, one focused assertion per test.

---

## For engineers

### Stack

| Layer | Choice |
| --- | --- |
| Web | Vite, React 19 with React Compiler, TanStack Router + Query, Tailwind, shadcn/ui |
| API | Express 5, Zod (shared with the web app) |
| Data | Prisma 7 on Supabase Postgres (local stack via the Supabase CLI) |
| Auth | Supabase Auth (email and password), JWTs checked by the API against Supabase's signing keys |
| Email | nodemailer over SMTP: local Supabase inbox (Mailpit) in dev and Playwright, Resend in production |
| Tests | Vitest, Playwright |
| Tooling | pnpm workspaces, TypeScript strict, ESLint, mise (Node 26), GitHub Actions |

```
apps/
  api/                 Express API, built by createApp()
    src/features/      One folder per glossary area, split into router, controller, service and data
    src/lib/           Infrastructure: database client, clock, HTTP errors, auth
    __test__/          Test app, seed factories and test databases the API tests share
  web/                 Vite + React single-page app
    src/features/      One folder per glossary area: components, queries and mutations
    __test__/          Checks that read the whole app, such as item placement and theme contrast
packages/
  eslint-config/       The lint config, split by concern, and the code-style rules with their tests
  shared/              Zod schemas and pure domain logic used by both apps
  tsconfig/            TypeScript presets: base, node and react
  vitest-config/       The Vitest preset: test report and coverage summary
docs/
  adr/                 Architecture decision records
  agents/              Configuration for the agent skills
  building-ui.md       How components are composed from shadcn/ui
GLOSSARY.md            The domain language (Venue, Rota, Shift, Staff Link, …)
CODING_STANDARDS.md    The judgement calls a reviewer checks in every diff
```

### Key decisions

- [ADR-0001](docs/adr/0001-venue-membership-and-404-scoping.md): access goes through a Venue Member table, and anything outside your venues is a 404.
- [ADR-0002](docs/adr/0002-staff-link-tokens-hashed-and-encrypted.md): staff link tokens are stored as a SHA-256 hash for lookup plus an AES-256-GCM encrypted copy.
- [ADR-0003](docs/adr/0003-shift-times-utc-week-by-start-in-venue-timezone.md): shifts store UTC instants; the day and week come from the start time in the venue's timezone.
- [ADR-0004](docs/adr/0004-stack.md): stack choices, including the Vite single-page app, React Compiler and email over SMTP.
- [ADR-0005](docs/adr/0005-i18n-english-only-with-typed-keys.md): all UI text goes through typed i18next keys, dates through shared `Intl` helpers, and API errors carry a code instead of a message.
- [ADR-0006](docs/adr/0006-hosting-on-render-with-migrations-from-github-actions.md): the web app and API run on Render from one origin, and GitHub Actions runs migrations before each deploy.
- [ADR-0007](docs/adr/0007-forms-with-react-hook-form-and-shared-zod-schemas.md): forms use React Hook Form, validated by the same shared Zod schemas as the API, with translated messages.
- [ADR-0008](docs/adr/0008-feature-folders-for-apps-web.md): `apps/web` groups code into feature folders named after glossary terms.
- [ADR-0009](docs/adr/0009-where-errors-show.md): errors show where the user can fix them, and never reveal which accounts exist.
- [ADR-0010](docs/adr/0010-api-feature-folders-with-layers.md): `apps/api` uses the same feature folders, each split into router, controller, service and data layers, with lint enforcing the imports between them.
- [ADR-0011](docs/adr/0011-no-code-comments.md): code carries no comments; names, structure and tests carry the meaning, and lint enforces it.
- [ADR-0012](docs/adr/0012-ask-about-this-week-streams-over-sse-from-an-injected-model.md): Ask about this week streams its answer as server-sent events over a POST, from a model passed into `createApp`, and is on only with an API key and the Preview Plan.
- [ADR-0019](docs/adr/0019-api-one-private-folder-per-endpoint.md): inside an `apps/api` feature, each endpoint gets a private folder holding its layers and tests, and only the feature's router and the dev seed import from it.

### Testing approach

The tests exist to keep `main` deployable (merging deploys), make refactoring safe, protect the risky rules (tenancy, clock changes, who is notified, row locks), show what the user sees, stay fast and deterministic (CI under 5 minutes), and make the right place for a new test obvious. [The November 2026 audit](docs/testing-audit-2026-11.md) measured the approach against those goals.

| Seam | What it covers | Tooling |
| --- | --- | --- |
| HTTP API | Almost all behaviour, including auth failures and cross-venue 404s. The default place for a new test | Vitest against `createApp`, real Postgres (a dedicated test database, truncated before each test) |
| Email | Who was and wasn't emailed on a Pro Venue, and which link they got, and that a Free Venue is sent nothing (#134) | In-memory outbox passed into `createApp` from #11. A test moves the Venue to Pro in the database, since no API does yet |
| Clock | "Upcoming", "has started", "No reply", March/October clock changes | API tests run on a fixed default instant passed into `createApp`; a time scenario sets its own. React and shared tests take instants as input. No test result depends on the day it runs |
| Row locks | Two requests racing on the same Staff Member or Rota | API tests that force the race: a second connection holds the row lock (`holdStaffMemberLock` in `test-app.ts`) until the request is blocked on it. The Staff Member lock is covered (#82); the Rota lock isn't yet (#113) |
| Shared logic | Week attribution, Shift times across clock changes, date formatting | Vitest unit tests in `packages/shared` |
| End to end | Independent journeys, one per area, through the real stack, on real time, with their Shifts two Weeks ahead so none starts during a run. Each creates its own User and Venue, setting up through the API what it isn't testing, so they run in parallel and one failure doesn't skip the others. One step per screen or message; rule variants stay in API tests | Playwright against local Supabase (`apps/web/e2e/*.e2e.ts`), with a screenshot of every step |
| Key screens | About 20 screens a reviewer should see change: each committed as a PNG, so a PR that changes one shows it before and after in **Files changed** | Playwright `toHaveScreenshot` (`apps/web/e2e/key-screens.screens.ts`) against the dev seed's busy Venue, with the browser and the API both fixed at 10:00 UTC on Wednesday 18 November 2026 |
| Migrations | Every new migration is atomic, free of statements known to break the API already running, and passes the base branch's API tests; the migrations together produce exactly `schema.prisma` | CI checks on every PR with migration changes: `pnpm lint:migrations`, then `pnpm test:migrations`; and on every run, `pnpm db:check-migrations` (ADR-0006) |

Coverage is information, never a gate. Every PR's CI report comment shows it per package and for the files the PR changed.

### Getting started

**Prerequisites:** [mise](https://mise.jdx.dev/), which installs the pinned Node 26 and pnpm, and Docker, which runs the local Supabase stack. The Supabase CLI is a dev dependency, so `pnpm install` brings it. On Linux with Docker Desktop, run `docker context use desktop-linux` once.

```sh
mise trust && mise install   # Node 26 + pnpm, pinned in mise.toml
pnpm install                 # also generates the Prisma client
cp .env.example .env         # values match the local Supabase stack
pnpm db:start                # local Supabase (Postgres + Auth) in Docker; first run downloads images
pnpm db:migrate              # apply Prisma migrations to the local database
pnpm dev                     # web on http://localhost:5173, API on http://localhost:3000
pnpm dev:seed                # or: seed a busy Venue for dev@seeded.com, then start pnpm dev
```

`pnpm dev` runs entirely on the local Supabase stack in Docker: the API's Postgres, Supabase Auth for sign-up and log-in, and the Mailpit inbox for email. The hosted Supabase project is only for the deployed app, and its values live in Render (see **Production**), never in `.env`. A fresh clone needs no hosted credentials, because `.env.example` holds the Supabase CLI's public local defaults.

Vite reads a `.env.production` only for `pnpm build`, never for `pnpm dev`. The `sign-up-and-venue` journey fails if the browser calls any `*.supabase.co` host.

**A busy Venue to sign into.** `pnpm dev:seed` rebuilds The Red Lion for `dev@seeded.com`, password `seeded`, then starts `pnpm dev`; `pnpm db:seed` does the same without starting the app, and plain `pnpm dev` never touches data. The Venue has a Kitchen (closed on Mondays) and a Bar, each with its own Opening Hours, Close-down Time and Roles, and 12 Staff Members, one Archived, most with weekly Hours, one Unavailable this Week and one next Week. Its Weeks are dated from today: last Week Published with every Shift answered, this Week Published with Confirmed, Declined and unanswered Shifts plus a Changed and a Removed one, next Week Published and unanswered, and the Week after a Draft with a Special Day. Before last Week come 8 more Published Weeks that vary the pattern (quiet Mondays and Tuesdays, busy Fridays and Saturdays, days off rotating, a swap, a Shift in another Role), and last year's Christmas Week, Published with Christmas Day closed and everyone in on Christmas Eve and Boxing Day. A Special Day that follows the Christmas Day Bank Holiday closes the Venue every year, and Liam is on Holiday for the first Christmas Week after the Draft (this year's, unless the seed runs from mid-December). The seed lives in `apps/api/src/dev-seed/`, so each branch seeds its own version: switch branches and run it again to see what that branch changed.

The seed refuses to run unless `DATABASE_URL` and `SUPABASE_URL` point at this machine. It applies any new migrations, then deletes `dev@seeded.com`'s Venue and builds it again through the app's own services, leaving every other User and Venue alone. If it fails because another branch left the database ahead of this one, `pnpm db:reset` clears everything, then run `pnpm db:seed` again. When a branch needs a state the shared Venue can't hold at the same time, such as an empty Venue, it adds a ticket seed, `apps/api/src/dev-seed/tickets/<issue>.ts` exporting `seedVenue`: `pnpm dev:seed <issue>` also builds that Venue for `<issue>@seeded.com`, password `seeded`, clearing only that User's Venue first.

Open http://localhost:5173 and you'll see the landing page. Choose **Start free** or **Sign up** to create an account (local sign-ups need no email confirmation). Your email address appears in the header. Stop the API and use the app: a banner says **Can't reach Rota Ready. Trying again…** and checks `/api/health` until the API is back, then the page reloads its data and shows **Back online**. A request still waiting after 5 seconds shows **This is taking longer than usual**, and the app gives up on it after 90 seconds. Turn the browser offline and the banner says **You're offline** instead. While the API is fine, the app makes no health checks. Open http://localhost:5173/?lng=pseudo to see every string as pseudo-text (dev builds, and builds made with `VITE_PSEUDO_LOCALE=true`), so any untranslated text stands out.

Every email sent locally lands in the local Supabase inbox (Mailpit) at http://127.0.0.1:54324, while `pnpm db:start` is running: Supabase Auth's and the app's, such as the Staff Link email from Publish on a Pro Venue. Local sign-up sends no Auth email, as in production, because email confirmation is off. Venues are on Free unless you set `venues.plan` to `pro` in the database, and Free sends no emails.

| Command | What it does |
| --- | --- |
| `pnpm test` | Unit and integration tests (Vitest) in every package. Needs `.env` and the local Supabase stack running (`pnpm db:start`). |
| `pnpm test:coverage` | The same tests with V8 coverage, written to each package's `coverage/`. It counts every source file, including ones no test loads. |
| `pnpm --filter @rota-ready/web e2e` | The Playwright journey against the real stack. Starts the API and web dev servers itself (or reuses running ones; with `E2E_BUILDS=true`, the production builds instead, as CI does); needs the local Supabase stack. First run: `pnpm --filter @rota-ready/web exec playwright install chromium`. |
| `pnpm --filter @rota-ready/web e2e:isolated` | The same journey on its own servers and its own database (see below), so it never tests dev servers already running from another branch or changes the dev database. Add `E2E_SCREENSHOTS=<dir>` to either command to save a screenshot after every step. |
| `pnpm --filter @rota-ready/web screens` | Takes the key screens on its own servers and database, like `e2e:isolated`, and compares each with its committed PNG in `apps/web/e2e/__screens__/`. It never rewrites a PNG unless you add `--update-snapshots=changed` (see **Key screens**). |
| `pnpm lint` | ESLint, including the React Compiler rules, with warnings treated as errors |
| `pnpm format` | Formats the repo with Prettier (`.prettierrc.json`). `pnpm format:check` only checks, as CI's `Formatting` job does on every run. Markdown, the lockfile, `apps/web/src/shadcn/`, generated files and migrations are left out (`.prettierignore`). The repo's `.vscode/settings.json` formats on save with the Prettier extension. |
| `pnpm typecheck` | TypeScript in every package |
| `pnpm build` | Production builds of the web app and the API |
| `pnpm --filter @rota-ready/api start` | Runs the built API (after `pnpm build`) |
| `pnpm db:stop` | Stops the local Supabase stack |
| `pnpm db:seed [<issue>]` | Rebuilds the busy Venue for `dev@seeded.com` (and a ticket seed's Venue for `<issue>@seeded.com`), password `seeded`, without starting the app. `pnpm dev:seed [<issue>]` does the same, then starts `pnpm dev`. Local databases only. |
| `pnpm screenshots` | Seeds the busy Venue into a database of its own on its own servers (as `e2e:isolated` does), then saves the README's and landing page's screenshots to `docs/images/` as WebP. Fails if any image is 200 KB or more. |
| `pnpm db:reset` | Wipes the local database, including Users and logins, and re-applies the Prisma migrations. Use it when a migration you'd already applied has changed. |
| `pnpm --filter @rota-ready/api db:migration --name <name>` | Creates a new migration from changes to `apps/api/prisma/schema.prisma` |
| `pnpm db:check-migrations` | Applies the migrations to a throwaway database and fails if they don't produce exactly `apps/api/prisma/schema.prisma`. Needs local Supabase running; never touches the dev database's data. |

The one-off Prettier reformat is listed in `.git-blame-ignore-revs`, which GitHub's blame view already skips. To make local `git blame` skip it too, run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once in your clone.

API integration tests run their files in parallel. Each run migrates a template database once and clones one database per Vitest worker from it, named after the run so checkouts can test at the same time, then drops them when the run ends. A run waits for a server-wide advisory lock before migrating, since the security baseline migration changes roles that every database on the server shares; the journey's run database and the migration tests take the same lock, through `apps/api/__test__/fresh-database.ts`. Every table is truncated before each test. They check tokens against a key pair generated in the test, through the same verifier production uses.

When the journey starts its own API (`e2e:isolated`, and `e2e` in CI), it creates a database named after the run, `rota_ready_e2e_run_<start seconds>_<random hex>`, applies this checkout's migrations to it, and drops it when the run ends, so the journey's Venues, Staff Members and Roles never land in the dev database. Supabase Auth still keeps its users in the stack's own database, which the API never reads: it only checks tokens against Auth's public keys.

`e2e:isolated` also asks the OS for four free ports for the API, the web server, the Anthropic stub and the gov.uk Bank Holidays stub, so two worktrees can run it at the same time; on an 8-core machine add `--workers=2` to each so the two runs don't starve each other into timeouts. A run that is killed leaves its database behind; the next run drops any run database older than an hour that nothing is connected to. `e2e` keeps the dev ports (API `:3000`, web `:5173`) and, outside CI, reuses dev servers that are already running, with the dev database.

CI splits the journey into shards (`--shard=<i>/<n>`, with the count in `ci.yml`'s `e2e` matrix), each a job with its own Supabase stack. Each shard writes a Playwright blob report. On a PR, the `e2e-report` job merges them into one `journey-report.json` for the CI report's slow journey files and one `journey-screenshots` artifact, and when a shard fails it uploads one merged HTML report. The required check fails if any shard fails. To reproduce one shard locally, add `--shard=1/2` to `e2e:isolated`.

**Key screens.** `apps/web/e2e/key-screens.screens.ts` takes about 20 curated screens at desktop width, plus the Staff Link page at phone width, and compares each with its PNG in `apps/web/e2e/__screens__/`, named after the screen. Nothing on them depends on the day it runs: the run seeds the dev seed's busy Venue as of a fixed instant (`FIXED_NOW` in `playwright.screens.config.ts`), the browser's clock is fixed there, and the API runs on a clock fixed there too (`pnpm --filter @rota-ready/api start:fixed-clock`). The Staff Link field is masked and the new Owner's random sign-up email is swapped for a fixed one before its screen is taken.

On every PR from this repo, CI's **Key screens** job runs them with `--update-snapshots=changed`, which rewrites only the PNGs that differ beyond a small threshold. When any changed, it commits them to the PR branch as `github-actions[bot]` ("test(screens): update the key screens CI took"), so **Files changed** shows each changed screen with GitHub's image diff (2-up, swipe, onion skin), and the CI report comment lists the screens the PR changes. That commit's own run takes the screens again, finds nothing changed and commits nothing. It never commits to `main` or to a fork's branch. To review, open **Files changed** and look at each PNG under `apps/web/e2e/__screens__/`. If the screens changed again on CI's own commit, a screen isn't deterministic: the job fails without pushing, to avoid a loop. It also fails when the token is set but the push is refused, such as after the token expires.

The PNGs are CI's: Chromium draws text a little differently on each machine, so take them on GitHub's Ubuntu runner and leave local runs comparing. Locally, `pnpm --filter @rota-ready/web screens` shows any difference in `apps/web/test-results/`; to rewrite a PNG on purpose, add `--update-snapshots=changed`, though CI rewrites it again on the PR if your machine draws it differently. To add a screen, add a step with `toHaveScreenshot('<screen>.png')` to the spec and push: CI commits the new PNG. To remove one, delete its step and its PNG.

CI pushes with a fine-grained personal access token, scoped to this repository with Contents read and write, in the `SCREENS_PUSH_TOKEN` Actions secret: a push with the built-in `GITHUB_TOKEN` starts no new run, so the PR's head commit would have no checks. Run `bash .github/scripts/screens-token-wizard.sh` to make or renew it. It also stores the expiry date in the `SCREENS_PUSH_TOKEN_EXPIRES` Actions variable, and CI warns on every PR from 14 days before. Until the secret exists, the job still passes: it lists the changed screens in the CI report, uploads them as the `changed-screens` artifact, and warns that it didn't push.

In CI each shard runs the journey against the production builds rather than the dev servers: it runs `pnpm build` with this shard's local Supabase settings, then sets `E2E_BUILDS=true`, so Playwright starts the API from `apps/api/dist/server.mjs` (`pnpm --filter @rota-ready/api start`) and serves `apps/web/dist` with `vite preview`, which proxies `/api` as the dev server does. The CI build also sets `VITE_PSEUDO_LOCALE=true` so the pseudo-locale steps still run; production builds leave it unset, so the pseudo-locale stays out of the production bundle. To run the same way locally, run `VITE_PSEUDO_LOCALE=true pnpm build`, then add `E2E_BUILDS=true` to `e2e:isolated`. Build again after every change, since the journey serves whatever `dist` holds, and move any `.env.production` aside first: `pnpm build` reads it, so the build would call hosted Supabase and the `sign-up-and-venue` journey would fail.

### Production

**Live:** https://rota-ready.onrender.com. The API sleeps after 15 minutes without traffic, so the first request after a quiet spell takes about a minute.

While the API wakes, the web app shows "This is taking longer than usual" after 5 seconds and waits up to 90 seconds before saying it can't reach the API. It behaves the same on any plan and in dev, and never calls the API just to keep it awake.

Merging to `main` runs CI, then the `deploy` job: it applies Prisma migrations to the production database, deploys the API at that exact commit and waits until it's live, then does the same for the web app. The job fails if a Render deploy fails ([ADR-0006](docs/adr/0006-hosting-on-render-with-migrations-from-github-actions.md)). Each layer goes live before the one above it, so every migration must work with the API that's already running, and every API change with the web app that's already running.

A change to docs only (every file a `*.md`, or under `docs/` or `.claude/` and not a script ESLint lints) still runs the `Formatting` job, since `.claude/settings.json` and other non-Markdown files there are formatted, but skips lint, typecheck, build, the tests, the journey and the deploy: the required `Lint, typecheck, test, build, e2e` check still runs and passes in seconds, because `.github/scripts/ci-gate.sh` counts a skipped job as passing only when `.github/scripts/docs-only.sh` found the change was docs only. On `main` it compares with the commit production last deployed, so a docs-only push after a failed or skipped deploy still deploys the code waiting behind it. On `main`, the `Production deploy ran` job then fails the run when code changed but the deploy didn't succeed (`.github/scripts/deploy-gate.sh`), so a skipped deploy can't hide behind a green run. The deploy job checks `needs.checks.result` itself, because GitHub's default `success()` is false whenever any job further up its chain was skipped, such as the PR-only `Key screens` job.

Secrets live in the hosts' secret stores, never in the repo:

| Where | Name | What it is |
| --- | --- | --- |
| GitHub `production` environment | `DATABASE_URL` | Supabase session pooler connection string (port 5432), used for migrations |
| GitHub `production` environment | `RENDER_API_DEPLOY_HOOK` | Deploy hook URL of the `rota-ready-api` service |
| GitHub `production` environment | `RENDER_WEB_DEPLOY_HOOK` | Deploy hook URL of the `rota-ready` static site |
| GitHub `production` environment | `RENDER_API_KEY` | Render API key with read access to deploys, used to wait for each deploy to go live |
| GitHub `production` environment (variable, not secret) | `RENDER_API_SERVICE_ID`, `RENDER_WEB_SERVICE_ID` | The `srv-…` IDs of `rota-ready-api` and `rota-ready` |
| GitHub repository Actions secret | `SCREENS_PUSH_TOKEN` | Fine-grained personal access token, this repository only, Contents read and write, that commits changed key screens to PR branches (**Key screens** above). Make or renew it with `bash .github/scripts/screens-token-wizard.sh` |
| GitHub repository Actions variable | `SCREENS_PUSH_TOKEN_EXPIRES` | That token's expiry date (`YYYY-MM-DD`); CI warns from 14 days before |
| Render `rota-ready-api` | `DATABASE_URL` | Same session pooler connection string |
| Render `rota-ready-api` | `SUPABASE_URL` | `https://<project-ref>.supabase.co`; the API checks tokens against its JWKS |
| Render `rota-ready-api` | `STAFF_LINK_KEY` | 32 random bytes, base64 (`openssl rand -base64 32`), encrypting stored Staff Link tokens ([ADR-0002](docs/adr/0002-staff-link-tokens-hashed-and-encrypted.md)). The API won't start without it, and losing it means regenerating every Staff Link |
| Render `rota-ready` | `VITE_SUPABASE_URL` | Same Supabase URL, built into the web app |
| Render `rota-ready` | `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (`sb_publishable_…`), safe to ship to browsers |
| Render `rota-ready-api` | `SMTP_URL` | Resend's SMTP endpoint with the API key as the password: `smtps://resend:<api-key>@smtp.resend.com:2465`. Use port 2465, because Render's free plan blocks outbound 25, 465 and 587, so sends on those ports time out and show as Failed |
| Render `rota-ready-api` | `EMAIL_FROM` | `Rota Ready <onboarding@resend.dev>`, Resend's test sender, until a domain is verified in Resend. It only delivers to the Resend account's own address, so emails to anyone else show as Failed |
| Render `rota-ready-api` | `WEB_URL` | `https://rota-ready.onrender.com`, the base of the Staff Links in emails |
| Render `rota-ready-api` | `ANTHROPIC_API_KEY` | Optional. A Claude Console API key for Ask about this week ([ADR-0012](docs/adr/0012-ask-about-this-week-streams-over-sse-from-an-injected-model.md)). Without it the feature is off for every Venue. Set a monthly spend limit in the Console |
| Render `rota-ready-api` | `ASK_MODEL`, `ASK_MAX_TOKENS` | Optional. Default to `claude-haiku-5-5` and `400` |
| Render `rota-ready-api` | `ASK_QUESTIONS_PER_10_MINUTES`, `ASK_QUESTIONS_PER_DAY` | Optional. Each User's limit on questions, in a rolling 10 minutes and 24 hours. Default to `10` and `50`. Held in memory, so they reset on each deploy |

To turn on Ask about this week for a Venue, set `ANTHROPIC_API_KEY` and put the Venue on the Preview Plan. Nobody can choose Preview in the app, so it's set in the Supabase SQL editor (or with `psql` against the local database):

```sql
UPDATE venues SET plan = 'preview' WHERE id = '<venue-id>';
```

The Venue's id is in the app's URL, after `/venues/`. Setting `plan` back to `'free'` turns the feature off again.

The Supabase project has the Data API and "Automatically expose new tables" turned off, and uses asymmetric (ES256) JWT signing keys. Supabase has no setting that turns RLS on for tables created by migrations, so the security baseline migration's event trigger does it. Both Render services track `main`.

#### Production auth and email settings

Rota Ready is a free proof of concept: no paid Supabase plan, no domain and no paid email service. These settings live in the Supabase and Render dashboards, where no agent can see them, so keep this table current when one changes. A change that only works with one of these changed, or with a paid service added, needs the go-ahead first.

| Setting | Value | What it means |
| --- | --- | --- |
| Email confirmation (Supabase: Authentication → Sign In / Providers → Email → Confirm email) | Off | A new User is logged in straight away, with no email. Signing up with an email that already belongs to a User shows an error, which reveals that the User exists (#38) |
| Phone confirmation (Supabase: Authentication → Sign In / Providers → Phone → Confirm phone) | Not checked | Measured locally (#38): Supabase only stops revealing existing Users at sign-up when this and email confirmation are both on, even with SMS off. Locally it's `[auth.sms] enable_confirmations` in `supabase/config.toml` |
| Auth email sender (Supabase: Authentication → Emails → SMTP Settings) | Supabase's built-in sender | As far as we know, it only reaches the project's team members and is rate-limited, so Supabase's own emails, such as sign-up confirmation, can't reach real Users. A real sender needs a verified domain |
| App email sender (Render `rota-ready-api`: `SMTP_URL`, `EMAIL_FROM`) | Resend's test sender, `onboarding@resend.dev` | Only Pro Venues send emails (#134), and no Venue can become Pro yet. Pro's Publish and Send Updates emails would only reach the Resend account's own address (see `EMAIL_FROM` above) |
| Site URL (Supabase: Authentication → URL Configuration) | `https://rota-ready.onrender.com` | Where links in Supabase's auth emails point |

### Roadmap

The MVP is complete. Its tickets, in order, each ending with a check you can click in the browser:

- [x] [#2](https://github.com/sjblurton/rota-ready/issues/2) App shell: monorepo, web app, API health check, CI
- [x] [#3](https://github.com/sjblurton/rota-ready/issues/3) Database: Prisma, local Supabase Postgres, integration test harness
- [x] [#17](https://github.com/sjblurton/rota-ready/issues/17) i18n foundation (English only)
- [x] [#4](https://github.com/sjblurton/rota-ready/issues/4) Sign up, log in, log out
- [x] [#5](https://github.com/sjblurton/rota-ready/issues/5) Create and rename the venue
- [x] [#6](https://github.com/sjblurton/rota-ready/issues/6) Deploy to production
- [x] [#7](https://github.com/sjblurton/rota-ready/issues/7) Manage staff members
- [x] [#8](https://github.com/sjblurton/rota-ready/issues/8) View a week and add shifts
- [x] [#9](https://github.com/sjblurton/rota-ready/issues/9) Edit and delete shifts
- [x] [#10](https://github.com/sjblurton/rota-ready/issues/10) Publish and the staff link page
- [x] [#11](https://github.com/sjblurton/rota-ready/issues/11) Publish emails staff links
- [x] [#12](https://github.com/sjblurton/rota-ready/issues/12) Confirm and decline
- [x] [#13](https://github.com/sjblurton/rota-ready/issues/13) Changes after publishing
- [x] [#14](https://github.com/sjblurton/rota-ready/issues/14) Send updates

Stretch goals:

- [x] [#15](https://github.com/sjblurton/rota-ready/issues/15) Copy last week

The Free plan, which finishes the MVP for real Venues:

- [x] [#133](https://github.com/sjblurton/rota-ready/issues/133) A landing page with a Free plan and a Pro plan coming soon
- [x] [#134](https://github.com/sjblurton/rota-ready/issues/134) Each Venue has a Plan; Free sends no emails, and Publish and Send Updates list who to tell with a Copy link
- [x] [#135](https://github.com/sjblurton/rota-ready/issues/135) Free allows up to 15 Staff Members per Venue
- [x] [#137](https://github.com/sjblurton/rota-ready/issues/137) An Upgrade to Pro button shows what Pro will offer

Since the MVP:

- [x] [#27](https://github.com/sjblurton/rota-ready/issues/27), [#96](https://github.com/sjblurton/rota-ready/issues/96) Migrations run atomically, pass a linter, and must pass the running API's tests
- [x] [#102](https://github.com/sjblurton/rota-ready/issues/102) Every PR gets a CI report comment with journey screenshots and coverage
- [x] [#82](https://github.com/sjblurton/rota-ready/issues/82) Tests that go red when the Staff Member row lock is missing
- [x] [#39](https://github.com/sjblurton/rota-ready/issues/39) An ended session signs the User out and says so on the login page
- [x] [#40](https://github.com/sjblurton/rota-ready/issues/40) A page that fails to load shows the error and Try again in its place
- [x] [#92](https://github.com/sjblurton/rota-ready/issues/92) [An audit of the testing approach](docs/testing-audit-2026-11.md)
- [x] [#95](https://github.com/sjblurton/rota-ready/issues/95) "told" renamed to "notified" across three deploys, without breaking the running API
- [x] [#140](https://github.com/sjblurton/rota-ready/issues/140) A map of decisions for the paid version, ending in [the Pro PRD](https://github.com/sjblurton/rota-ready/issues/152)

### Future work

The [future-work board](https://github.com/users/sjblurton/projects/2) groups what's next by theme:

- **Paid version:** [the Pro PRD](https://github.com/sjblurton/rota-ready/issues/152), and what needs a paid plan, a domain or an email sender, such as a sign-up that never reveals whether an email already belongs to a User
- **Product:** one history of what each Staff Member was notified about, the Staff Link page at phone width in the journey, and more
- **Engineering:** faster CI, more row-lock tests, the journey against production builds, lint rules, and list rows built on shadcn's Item
- **Agent workflow:** guardrails and skills for the agents that build the app

Other ideas, not yet ticketed: open (unassigned) Shifts, shift swaps, and availability and time off.

---

## Author

**Simon Blurton**: [LinkedIn](https://www.linkedin.com/in/simon-blurton)

© Simon Blurton. All rights reserved. The code is public for portfolio purposes only. No licence is granted to use, copy, modify or distribute it.
