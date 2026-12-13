<p align="center">
  <img src="apps/web/public/favicon.svg" alt="The Rota Ready logo: a near-black rounded square with three staggered white bars, one of them ending in a green bar" width="72">
</p>

# Rota Ready

**Weekly staff rotas for UK bars and restaurants.** Owners build the week, and staff confirm their shifts from a private link.

[![CI](https://github.com/sjblurton/rota-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/sjblurton/rota-ready/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live_demo-rota--ready.onrender.com-brightgreen)](https://rota-ready.onrender.com)
[![Projects board](https://img.shields.io/badge/board-Rota_Ready_MVP-blue)](https://github.com/users/sjblurton/projects/1)
[![Future work](https://img.shields.io/badge/board-future_work-blueviolet)](https://github.com/users/sjblurton/projects/2)
[![PRD](https://img.shields.io/badge/PRD-%231-informational)](https://github.com/sjblurton/rota-ready/issues/1)
[![Pro PRD](https://img.shields.io/badge/Pro_PRD-%23152-informational)](https://github.com/sjblurton/rota-ready/issues/152)
[![Ask PRD](https://img.shields.io/badge/Ask_PRD-%23159-informational)](https://github.com/sjblurton/rota-ready/issues/159)
[![API docs](https://img.shields.io/badge/API_docs-Scalar-orange)](https://rota-ready.onrender.com/api/docs)

Built by an ex-chef who has been on the wrong end of a WhatsApp rota.

This README has these sections, in the order a new reader needs them:

- [What it is](#what-it-is): screenshots, the Plans and Ask about this week.
- [Getting started](#getting-started): run the app on your machine and sign in to a busy Venue.
- [How-to guides](#how-to-guides): tasks you do while you work on the app.
- [Reference](#reference): commands, stack, layout, tests, CI and production.
- [How it's built](#how-its-built): the workflow and the testing choices behind it.
- [Roadmap](#roadmap): what is done and what comes next.

## What it is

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

The screenshots come from the real app. To take them again, see [Retake the README screenshots](#retake-the-readme-screenshots).

### Plans

[The landing page](https://rota-ready.onrender.com) offers two Plans:

- **Free** is the working app today. It has one Venue, up to 15 Staff Members who aren't archived, weekly Rotas, Publish, Send Updates and Copy Last Week. Staff Members confirm or decline from their Staff Link. On Free, Rota Ready sends Staff Members nothing. Publish and Send Updates list each Staff Member to tell, with a **Copy link** button. Send Updates also lists what changed.
- **Pro** is coming soon. Rota Ready emails each Staff Member their Staff Link and what changed, sends an email Reminder the day before each Shift, and allows unlimited Staff Members. Texts are optional, paid per text up to a monthly limit the Owner sets. More than one Venue, and Managers, come in a later version.

<p align="center">
  <img src="docs/images/send-updates.webp" alt="The Updates dialog on Free after Send Updates, listing a Staff Member with a changed and a removed Shift, and a Copy link button" width="420">
  <br>
  <em>On Free, Send Updates lists who to tell and what changed, with a Copy link for each</em>
</p>

### Ask about this week

On a Venue on the Preview Plan, the Owner can ask a question about the Week on screen, such as "Who's working Friday night?" or "How many hours are on this week?". The answer streams in from Claude as it's written. Ask about this week reads the Rota and never changes it, and it answers only from the Shifts shown. The Owner can stop an answer partway and keep what has arrived, or select **Retry** after an error.

<p align="center">
  <img src="docs/images/ask-about-this-week.gif" alt="The Ask about this week panel under the Rota grid: the Owner asks how many hours in total there are this week, and the answer streams in: each Shift runs 09:00 to 17:00, which is 8 hours, there are 13 Shifts, so the total is 104 hours" width="800">
  <br>
  <em>Ask about this week: the answer streams in from Claude, using only the Shifts on the Rota</em>
</p>

The feature is a worked example of a streaming AI interface ([ADR-0012](docs/adr/0012-ask-about-this-week-streams-over-sse-from-an-injected-model.md), [PRD #159](https://github.com/sjblurton/rota-ready/issues/159)). It shows these parts of one:

- server-sent events over a POST
- a model passed into the API, so tests need no key
- a model call that stops when the Owner stops the answer or leaves the page
- **Retry** after an error partway through an answer
- one screen-reader announcement per outcome, not one per word
- keyboard use, with focus that always lands in the question box
- cost limits, including a limit on questions per User

### A proof of concept

Nothing is for sale yet. The only paid service is the Claude API behind Ask about this week, capped by a monthly spend limit. [The Pro PRD](https://github.com/sjblurton/rota-ready/issues/152) plans the paid version: what Pro includes, pricing and texts, Stripe, Twilio and Resend, what has to be in place first, and the break-even point. The PRD came out of a [map of eight decisions](https://github.com/sjblurton/rota-ready/issues/140), which includes research into SMS, payment providers and running costs.

**Built AI-first, human-verified.** AI agents write the code from small, fully specified tickets. I check every change in the browser and review it. I merge it only when the tests against a real database pass. [How it's built](#how-its-built) explains the workflow and what "verified" means here.

## Getting started

In this section you run Rota Ready on your machine, sign in to a busy Venue, and see the app's email and error states. Everything runs on a local Supabase stack in Docker, so you need no hosted credentials.

### Install the tools

You need these tools:

- [mise](https://mise.jdx.dev/), which installs the pinned Node 26 and pnpm.
- Docker, which runs the local Supabase stack. On Linux with Docker Desktop, run `docker context use desktop-linux` once.

The Supabase CLI is a dev dependency, so `pnpm install` installs it.

### Start the app

1. Install Node and pnpm, at the versions pinned in `mise.toml`:

   ```sh
   mise trust && mise install
   ```

2. Install the dependencies. This step also generates the Prisma client.

   ```sh
   pnpm install
   ```

3. Copy the example environment file. Its values match the local Supabase stack.

   ```sh
   cp .env.example .env
   ```

4. Start local Supabase (Postgres and Auth) in Docker. The first run downloads the images.

   ```sh
   pnpm db:start
   ```

5. Apply the Prisma migrations to the local database:

   ```sh
   pnpm db:migrate
   ```

6. Seed a busy Venue and start the app:

   ```sh
   pnpm dev:seed
   ```

   The seed prints `Seeded dev@seeded.com (password: seeded)`, then starts the web app and the API. The web app is on http://localhost:5173 and the API is on http://localhost:3000. To start the app without seeding, run `pnpm dev`. Plain `pnpm dev` never changes data.

The API docs are at http://localhost:5173/api/docs (Scalar, through the web app's proxy, as in production) and the OpenAPI document at http://localhost:5173/api/openapi.json.

### Sign in to the busy Venue

1. Open http://localhost:5173. You see the landing page.
2. Choose **Log in**.
3. Log in as `dev@seeded.com` with the password `seeded`.
4. Open The Red Lion.

The Red Lion has these parts:

- A Kitchen, closed on Mondays, and a Bar. Each has its own Opening Hours, Close-down Time and Roles.
- 12 Staff Members. One is Archived, and most have weekly Hours. One is Unavailable this Week and one next Week.
- Weeks dated from today:
  - Last Week is Published with every Shift answered.
  - This Week is Published with Confirmed, Declined and unanswered Shifts, plus a Changed Shift and a Removed one.
  - Next Week is Published and unanswered.
  - The Week after that is a Draft with a Special Day.
- 8 more Published Weeks before last Week. They vary the pattern: quiet Mondays and Tuesdays, busy Fridays and Saturdays, rotating days off, a swap, and a Shift in another Role.
- Last year's Christmas Week, Published with Christmas Day closed and everyone in on Christmas Eve and Boxing Day.
- A Special Day that follows the Christmas Day Bank Holiday and closes the Venue every year.
- Liam on Holiday for the first Christmas Week after the Draft. That Week is this year's, unless the seed runs from mid-December.

### Sign up as a new Owner

1. Open http://localhost:5173 and choose **Start free** or **Sign up**.
2. Create an account. Sign-up needs no email confirmation, locally or in production, so Rota Ready logs you in and asks for your Venue's name and timezone. Your email address appears in the header.

### See what happens when the API is down

1. Stop the API.
2. Use the app. A banner says **Can't reach Rota Ready. Trying again…** and checks `/api/health` until the API is back.
3. Start the API again. The page reloads its data and shows **Back online**.
4. Turn the browser offline. The banner says **You're offline**.

A request that is still waiting after 5 seconds shows **This is taking longer than usual**, and the app gives up on it after 90 seconds. While the API is fine, the app makes no health checks.

### See every string in pseudo-text

Open http://localhost:5173/?lng=pseudo. Every string shows as pseudo-text, so untranslated text stands out. The pseudo-locale is in dev builds and in builds made with `VITE_PSEUDO_LOCALE=true`.

### Read the emails the app sends

Open the local Supabase inbox (Mailpit) at http://127.0.0.1:54324 while `pnpm db:start` is running. Every email sent locally lands there, from Supabase Auth and from the app, such as the Staff Link email from Publish on a Pro Venue.

Local sign-up sends no Auth email, as in production, because email confirmation is off. Venues are on Free, and Free sends no emails. To see the app's emails, [put a Venue on Pro](#put-a-venue-on-pro-or-preview).

## How-to guides

### Reseed the busy Venue

`pnpm dev:seed` rebuilds The Red Lion for `dev@seeded.com`, then starts `pnpm dev`. To rebuild it without starting the app, run `pnpm db:seed`.

The seed lives in `apps/api/src/dev-seed/`, so each branch seeds its own version. To see what a branch changed, switch to it and run the seed again.

The seed works like this:

- It refuses to run unless `DATABASE_URL` and `SUPABASE_URL` point at this machine.
- It applies any new migrations.
- It deletes `dev@seeded.com`'s Venue and builds it again through the app's own services. It leaves every other User and Venue alone.

If the seed fails because another branch left the database ahead of this one, run `pnpm db:reset`, which clears everything. Then run `pnpm db:seed` again.

### Add a ticket seed

Add a ticket seed when a branch needs a state that the shared Venue can't hold at the same time, such as an empty Venue.

1. Add `apps/api/src/dev-seed/tickets/<issue>.ts`, exporting `seedVenue`.
2. Run `pnpm dev:seed <issue>`.

The seed also builds that Venue for `<issue>@seeded.com`, password `seeded`. It clears only that User's Venue first.

### Run the tests

1. Make sure `.env` exists and local Supabase is running (`pnpm db:start`).
2. Run the unit and integration tests in every package:

   ```sh
   pnpm test
   ```

To see V8 coverage as well, run `pnpm test:coverage`.

### Run the journey

The journey is the Playwright suite in `apps/web/e2e/`. It runs against the real stack and needs local Supabase.

1. Before the first run, install Chromium:

   ```sh
   pnpm --filter @rota-ready/web exec playwright install chromium
   ```

2. Run the journey on its own servers and its own database:

   ```sh
   pnpm --filter @rota-ready/web e2e:isolated
   ```

`e2e:isolated` never tests dev servers already running from another branch, and it never changes the dev database. Two worktrees can run it at the same time. On an 8-core machine, add `--workers=2` to each run so that the two runs don't slow each other down until they time out.

To use the dev ports and the dev database, run `pnpm --filter @rota-ready/web e2e`. Outside CI, it reuses dev servers that are already running.

To save a screenshot after every step, add `E2E_SCREENSHOTS=<dir>` to either command.

To reproduce one CI shard locally, add `--shard=1/2` to `e2e:isolated`.

### Run the journey against production builds

CI runs the journey against the production builds. To do the same locally:

1. Move any `.env.production` aside. `pnpm build` reads it, so the build would call hosted Supabase, and the `sign-up-and-venue` journey would fail.
2. Build with the pseudo-locale on:

   ```sh
   VITE_PSEUDO_LOCALE=true pnpm build
   ```

3. Run the journey on the builds:

   ```sh
   E2E_BUILDS=true pnpm --filter @rota-ready/web e2e:isolated
   ```

The journey serves whatever `dist` holds, so build again after every change.

### Check the key screens

The key screens are about 20 committed PNGs in `apps/web/e2e/__screens__/` ([Key screens](#key-screens) describes them). CI takes them on its own runner, so use local runs only to compare.

- To compare locally, run `pnpm --filter @rota-ready/web screens`. Any difference shows in `apps/web/test-results/`.
- To rewrite a PNG on purpose, add `--update-snapshots=changed`. CI rewrites it again on the PR if your machine draws it differently.
- To add a screen, add a step with `toHaveScreenshot('<screen>.png')` to `apps/web/e2e/key-screens.screens.ts` and push. CI commits the new PNG.
- To remove a screen, delete its step and its PNG.
- To review a PR's screens, open **Files changed** and look at each PNG under `apps/web/e2e/__screens__/`.

### Retake the README screenshots

Run this after a change to a screen shown in this README:

```sh
pnpm screenshots
```

It seeds the busy Venue into a database of its own, on its own servers, so the dev database stays as it is. It saves each screen to `docs/images/` as WebP, and fails if any image is 200 KB or more.

### Change the database schema

Read [ADR-0006](docs/adr/0006-hosting-on-render-with-migrations-from-github-actions.md) and the **Database migrations** section of [AGENTS.md](AGENTS.md) first.

1. Change `apps/api/prisma/schema.prisma`.
2. Create the migration:

   ```sh
   pnpm --filter @rota-ready/api db:migration --name <name>
   ```

3. Check that the migrations produce exactly `schema.prisma`:

   ```sh
   pnpm db:check-migrations
   ```

If a migration that you already applied has changed, run `pnpm db:reset`. It wipes the local database, including Users and logins, and applies the migrations again.

### Put a Venue on Pro or Preview

Nobody can choose a plan in the app yet. Set `venues.plan` with `psql` against the local database, or in the Supabase SQL editor in production. The Venue's id is in the app's URL, after `/venues/`.

- To see the app's emails locally, set `plan` to `'pro'`.
- To turn on Ask about this week, set `ANTHROPIC_API_KEY` and set `plan` to `'preview'`:

  ```sql
  UPDATE venues SET plan = 'preview' WHERE id = '<venue-id>';
  ```

- To try Draft with AI as well, also set `DRAFT_ENABLED=true` in your `.env`, restart the API, run `pnpm dev:seed`, sign in as `dev@seeded.com` / `seeded`, and open a Draft Week that has not started. The button sits next to Copy Last Week. It calls the real Claude API and costs money, so use a Console key with a spend limit, then run `pnpm --filter @rota-ready/api draft:cost` to see what each draft cost.

To turn the feature off again, set `plan` back to `'free'`.

### Skip the Prettier reformat in `git blame`

The one-off Prettier reformat is listed in `.git-blame-ignore-revs`, which GitHub's blame view already skips. To make local `git blame` skip it too, run this once in your clone:

```sh
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

### Renew the screens push token

Run `bash .github/scripts/screens-token-wizard.sh`. It makes or renews `SCREENS_PUSH_TOKEN` and stores the expiry date in `SCREENS_PUSH_TOKEN_EXPIRES`. CI warns on every PR from 14 days before the token expires.

## Reference

### Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Starts the web app on http://localhost:5173 and the API on http://localhost:3000. Never changes data. |
| `pnpm dev:seed [<issue>]` | Runs `pnpm db:seed [<issue>]`, then `pnpm dev`. |
| `pnpm db:start` | Starts the local Supabase stack (Postgres, Auth and the Mailpit inbox) in Docker. |
| `pnpm db:stop` | Stops the local Supabase stack. |
| `pnpm db:migrate` | Applies the Prisma migrations to the local database. |
| `pnpm db:seed [<issue>]` | Rebuilds the busy Venue for `dev@seeded.com`, and a ticket seed's Venue for `<issue>@seeded.com`, password `seeded`, without starting the app. Local databases only. |
| `pnpm db:reset` | Wipes the local database, including Users and logins, and applies the Prisma migrations again. |
| `pnpm --filter @rota-ready/api db:migration --name <name>` | Creates a new migration from changes to `apps/api/prisma/schema.prisma`. |
| `pnpm db:check-migrations` | Applies the migrations to a throwaway database and fails if they don't produce exactly `apps/api/prisma/schema.prisma`. Needs local Supabase running. Never touches the dev database's data. |
| `pnpm lint:migrations` | Checks that each new migration runs in a transaction, and lints it with squawk. |
| `pnpm test:migrations` | Runs `main`'s API tests against this branch's migrations. |
| `pnpm test` | Unit and integration tests (Vitest) in every package. Needs `.env` and the local Supabase stack running. |
| `pnpm test:coverage` | The same tests with V8 coverage, written to each package's `coverage/`. It counts every source file, including ones no test loads. |
| `pnpm --filter @rota-ready/web e2e` | The Playwright journey against the real stack, on the dev ports. Starts the API and web dev servers, or reuses running ones. With `E2E_BUILDS=true`, it starts the production builds instead, as CI does. Needs the local Supabase stack. |
| `pnpm --filter @rota-ready/web e2e:isolated` | The same journey on its own servers and its own database. |
| `pnpm --filter @rota-ready/web screens` | Takes the key screens on their own servers and database, as `e2e:isolated` does, and compares each with its committed PNG in `apps/web/e2e/__screens__/`. Never rewrites a PNG unless you add `--update-snapshots=changed`. |
| `pnpm screenshots` | Seeds the busy Venue into a database of its own on its own servers, as `e2e:isolated` does, then saves the README's and landing page's screenshots to `docs/images/` as WebP. Fails if any image is 200 KB or more. |
| `pnpm lint` | ESLint, type-aware, including the React Compiler rules and the repo's own `code-style` rules, with warnings treated as errors. |
| `pnpm format` | Formats the repo with Prettier (`.prettierrc.json`). |
| `pnpm format:check` | Checks the formatting without changing files, as CI's `Formatting` job does on every run. |
| `pnpm typecheck` | TypeScript in every package. |
| `pnpm build` | Production builds of the web app and the API. |
| `pnpm --filter @rota-ready/api start` | Runs the built API, after `pnpm build`. |
| `pnpm wt <dir> [<branch>]` | Adds a worktree at `<dir>`, detached on `origin/<branch>` (default `main`), copies `.env` into it and installs. |
| `pnpm wt:done <dir>` | Removes the worktree once everything in it is committed and pushed. |

### Formatting

Prettier formats the repo, with its config in `.prettierrc.json`. `.prettierignore` leaves out Markdown, the lockfile, `apps/web/src/shadcn/`, generated files, migrations, `supabase/`, the key screens and `docs/images/`. The repo's `.vscode/settings.json` formats on save with the Prettier extension.

### Stack

| Layer | Choice |
| --- | --- |
| Web | Vite, React 19 with React Compiler, TanStack Router and Query, Tailwind, shadcn/ui |
| API | Express 5, Zod (shared with the web app) |
| Data | Prisma 7 on Supabase Postgres (local stack through the Supabase CLI) |
| Auth | Supabase Auth (email and password), with JWTs checked by the API against Supabase's signing keys |
| Email | nodemailer over SMTP: the local Supabase inbox (Mailpit) in dev and Playwright, Resend in production |
| Tests | Vitest, Playwright |
| Tooling | pnpm workspaces, TypeScript strict, ESLint with type-aware rules, Prettier, mise (Node 26), GitHub Actions |

### Repository layout

```
apps/
  api/                 Express API, built by createApp()
    src/routes/        One folder per glossary area, with one router per feature and a private folder per endpoint for its controller, service and data layers
    src/modules/       Domain code two or more routes share, one folder per domain idea (until-close, shifts, rotas)
    src/contracts/     endpoint(), access guards and the OpenAPI document built from every contract
    src/lib/           Infrastructure: database client, clock, HTTP errors, auth
    src/dev-seed/      The dev seed's busy Venue and ticket seeds
    prisma/            schema.prisma and the migrations
    __test__/          Test app, seed factories and test databases the API tests share
  web/                 Vite + React single-page app
    src/features/      One folder per glossary area, with kind folders such as components/ and queries/, one folder per item
    src/shadcn/        shadcn/ui components, written by the shadcn CLI only
    e2e/               The Playwright journey, the key screens and the README screenshots
    __test__/          Checks that read the whole app, such as item placement and theme contrast
    public/            The logo, as favicon.svg, favicon.ico and apple-touch-icon.png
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

- [ADR-0001](docs/adr/0001-venue-membership-and-404-scoping.md): access goes through a Venue Member table, and anything outside your Venues is a 404.
- [ADR-0002](docs/adr/0002-staff-link-tokens-hashed-and-encrypted.md): Staff Link tokens are stored as a SHA-256 hash for lookup plus an AES-256-GCM encrypted copy.
- [ADR-0003](docs/adr/0003-shift-times-utc-week-by-start-in-venue-timezone.md): Shifts store UTC instants. The day and Week come from the start time in the Venue's timezone.
- [ADR-0004](docs/adr/0004-stack.md): stack choices, including the Vite single-page app, React Compiler and email over SMTP.
- [ADR-0005](docs/adr/0005-i18n-english-only-with-typed-keys.md): all UI text goes through typed i18next keys, dates go through shared `Intl` helpers, and API errors carry a code instead of a message.
- [ADR-0006](docs/adr/0006-hosting-on-render-with-migrations-from-github-actions.md): the web app and API run on Render from one origin, and GitHub Actions runs migrations before each deploy.
- [ADR-0007](docs/adr/0007-forms-with-react-hook-form-and-shared-zod-schemas.md): forms use React Hook Form, validated by the same shared Zod schemas as the API, with translated messages.
- [ADR-0008](docs/adr/0008-feature-folders-for-apps-web.md): `apps/web` groups code into feature folders named after glossary terms.
- [ADR-0009](docs/adr/0009-where-errors-show.md): errors show where the user can fix them, and never reveal which accounts exist.
- [ADR-0010](docs/adr/0010-api-feature-folders-with-layers.md): `apps/api` uses the same feature folders, each split into router, controller, service and data layers, with lint enforcing the imports between them.
- [ADR-0011](docs/adr/0011-no-code-comments.md): code carries no comments. Names, structure and tests carry the meaning, and lint enforces the rule.
- [ADR-0012](docs/adr/0012-ask-about-this-week-streams-over-sse-from-an-injected-model.md): Ask about this week streams its answer as server-sent events over a POST, from a model passed into `createApp`. It is on only with an API key and the Preview Plan.
- [ADR-0013](docs/adr/0013-departments-split-a-venue-into-rotas.md): a Venue is split into Departments, each with its own Rota, and every Venue has at least one.
- [ADR-0014](docs/adr/0014-colour-palette-a-with-aa-contrast-checked-by-machines.md): six state colours from palette A, never used alone, with every pair checked for WCAG AA contrast.
- [ADR-0016](docs/adr/0016-special-days-set-hours-per-department.md): a Special Day can set each Department's hours on its own.
- [ADR-0018](docs/adr/0018-web-kind-folders-with-one-folder-per-item.md): `apps/web` puts each item in its own folder, inside a kind folder.
- [ADR-0019](docs/adr/0019-api-one-private-folder-per-endpoint.md): inside an `apps/api` feature, each endpoint gets a private folder holding its layers and tests, and only the feature's router and the dev seed import from it.
- [ADR-0020](docs/adr/0020-endpoint-contracts-drive-mounting-parsing-and-docs.md): each endpoint declares a contract that mounts the route, parses its input and builds the OpenAPI document Scalar shows at `/api/docs`.
- [ADR-0021](docs/adr/0021-api-routes-and-modules.md): `apps/api` splits into `routes/` for what the API serves and `modules/` for the domain code routes share.

### Test seams

| Seam | What it covers | Tooling |
| --- | --- | --- |
| HTTP API | Almost all behaviour, including auth failures and cross-venue 404s. The default place for a new test | Vitest against `createApp`, real Postgres (a dedicated test database, truncated before each test) |
| Email | Who was and wasn't emailed on a Pro Venue, and which link they got, and that a Free Venue is sent nothing (#134) | In-memory outbox passed into `createApp` from #11. A test moves the Venue to Pro in the database, since no API does yet |
| Clock | "Upcoming", "has started", "No reply", March and October clock changes | API tests run on a fixed default instant passed into `createApp`. A time scenario sets its own. React and shared tests take instants as input. No test result depends on the day it runs |
| Row locks | Two requests racing on the same Staff Member or Rota | API tests that force the race: a second connection holds the row lock (`holdStaffMemberLock` in `test-app.ts`) until the request is blocked on it. The Staff Member lock is covered (#82). The Rota lock isn't yet (#113) |
| Shared logic | Week attribution, Shift times across clock changes, date formatting | Vitest unit tests in `packages/shared` |
| End to end | Independent journeys, one per area, through the real stack, on real time, with their Shifts two Weeks ahead so none starts during a run. Each creates its own User and Venue, and sets up through the API what it isn't testing, so the journeys run in parallel and one failure doesn't skip the others. One step per screen or message. Rule variants stay in API tests | Playwright against local Supabase (`apps/web/e2e/*.e2e.ts`), with a screenshot of every step |
| Key screens | About 20 screens a reviewer should see change, each committed as a PNG, so a PR that changes one shows it before and after in **Files changed** | Playwright `toHaveScreenshot` (`apps/web/e2e/key-screens.screens.ts`) against the dev seed's busy Venue, with the browser and the API both fixed at 10:00 UTC on Wednesday 18 November 2026 |
| Migrations | Every new migration is atomic, free of statements known to break the API already running, and passes the base branch's API tests. The migrations together produce exactly `schema.prisma` | CI checks on every PR with migration changes: `pnpm lint:migrations`, then `pnpm test:migrations`. On every run: `pnpm db:check-migrations` (ADR-0006) |

Coverage is information, never a gate. Every PR's CI report comment shows it per package and for the files the PR changed.

### Test databases

**API integration tests** run their files in parallel. Each run does the following:

- It waits for a server-wide advisory lock, then migrates a template database once. The lock is there because the security baseline migration changes roles that every database on the server shares. The journey's run database and the migration tests take the same lock, through `apps/api/__test__/fresh-database.ts`.
- It clones one database per Vitest worker from the template. The databases are named after the run, so two checkouts can test at the same time.
- It truncates every table before each test.
- It drops the databases when the run ends.

The tests check tokens against a key pair generated in the test, through the same verifier production uses.

**The journey** creates a database named after the run when it starts its own API (`e2e:isolated`, and `e2e` in CI). The name is `rota_ready_e2e_run_<start seconds>_<random hex>`. The journey applies this checkout's migrations to it and drops it when the run ends, so the journey's Venues, Staff Members and Roles never land in the dev database. A run that is killed leaves its database behind. The next run drops any run database that is older than an hour and has no connections. Supabase Auth still keeps its users in the stack's own database. The API never reads that database. It only checks tokens against Auth's public keys.

### Ports

| What | `pnpm dev` | `e2e` | `e2e:isolated` |
| --- | --- | --- | --- |
| Web app | `5173` | `5173` | A free port from the OS |
| API | `3000` | `3000` | A free port from the OS |
| Anthropic stub | Not started | `3001` | A free port from the OS |
| gov.uk Bank Holidays stub | Not started | `3002` | A free port from the OS |
| Mailpit inbox | `54324` | `54324` | `54324` |

### Local and hosted Supabase

`pnpm dev` runs on the local Supabase stack in Docker: the API's Postgres, Supabase Auth for sign-up and log-in, and the Mailpit inbox for email. The hosted Supabase project is only for the deployed app. Its values live in Render (see [Production](#production)), never in `.env`. A fresh clone needs no hosted credentials, because `.env.example` holds the Supabase CLI's public local defaults.

Vite reads a `.env.production` only for `pnpm build`, never for `pnpm dev`. The `sign-up-and-venue` journey fails if the browser calls any `*.supabase.co` host.

### CI

**Journey shards.** CI splits the journey into shards (`--shard=<i>/<n>`, with the count in `ci.yml`'s `e2e` matrix). Each shard is a job with its own Supabase stack, and each writes a Playwright blob report. On a PR, the `e2e-report` job merges the reports into one `journey-report.json` for the CI report's slow journey files and one `journey-screenshots` artifact. When a shard fails, the job uploads one merged HTML report. The required check fails if any shard fails.

**Production builds.** Each shard runs the journey against the production builds, not the dev servers. It runs `pnpm build` with the shard's local Supabase settings, then sets `E2E_BUILDS=true`. Playwright then starts the API from `apps/api/dist/server.mjs` (`pnpm --filter @rota-ready/api start`) and serves `apps/web/dist` with `vite preview`, which proxies `/api` as the dev server does. The CI build sets `VITE_PSEUDO_LOCALE=true` so that the pseudo-locale steps still run. Production builds leave it unset, so the pseudo-locale stays out of the production bundle.

**CI report.** CI posts a "CI report" comment on each PR. It links the `journey-screenshots` download, so a reviewer can see each screen without running the app. It also shows test coverage for every source file and for the files the PR changed, and lists the test files and journey files that run slowest against their run's median. A slow journey file only warns. A test file far over its median fails CI.

**Docs-only changes.** A change is docs only when each changed file passes one of two tests. Either the file is a `*.md`, or the file is under `docs/` or `.claude/` and ESLint doesn't lint it. A docs-only change still runs the `Formatting` job, because `.claude/settings.json` and other non-Markdown files there are formatted. It skips lint, typecheck, build, the tests, the journey and the deploy. The required `Lint, typecheck, test, build, e2e` check still runs and passes in seconds, because `.github/scripts/ci-gate.sh` counts a skipped job as passing only when `.github/scripts/docs-only.sh` found the change was docs only. On `main`, the docs-only check compares with the commit that production last deployed, so a docs-only push after a failed or skipped deploy still deploys the code changes that production doesn't have yet.

**Deploy gate.** On `main`, the `Production deploy ran` job fails the run when code changed but the deploy didn't succeed (`.github/scripts/deploy-gate.sh`). So a run never passes when code changed and the deploy was skipped. The deploy job checks `needs.checks.result` itself, because GitHub's default `success()` is false whenever any job further up its chain was skipped, such as the PR-only `Key screens` job.

### Key screens

`apps/web/e2e/key-screens.screens.ts` takes about 20 curated screens at desktop width, plus the Staff Link page at phone width. It compares each with its PNG in `apps/web/e2e/__screens__/`, named after the screen.

Nothing on the screens depends on the day they run:

- The run seeds the dev seed's busy Venue as of a fixed instant (`FIXED_NOW` in `playwright.screens.config.ts`).
- The browser's clock is fixed at that instant.
- The API runs on a clock fixed at that instant too (`pnpm --filter @rota-ready/api start:fixed-clock`).
- The Staff Link field is masked, and the new Owner's random sign-up email is swapped for a fixed one before its screen is taken.

The PNGs are CI's. Chromium draws text a little differently on each machine, so CI takes them on GitHub's Ubuntu runner.

On every PR from this repo, CI's **Key screens** job runs with `--update-snapshots=changed`, which rewrites only the PNGs that differ beyond a small threshold. When any PNG changed, the job commits it to the PR branch as `github-actions[bot]` ("test(screens): update the key screens CI took"). **Files changed** then shows each changed screen with GitHub's image diff (2-up, swipe and onion skin), and the CI report comment lists the screens the PR changes. That commit's own run takes the screens again, finds nothing changed and commits nothing. The job never commits to `main` or to a fork's branch.

The job fails without pushing when the screens changed again on CI's own commit, because that means a screen isn't deterministic, and pushing would start a loop. It also fails when the token is set but the push is refused, such as after the token expires.

CI pushes with a fine-grained personal access token in the `SCREENS_PUSH_TOKEN` Actions secret, scoped to this repository with Contents read and write. A push with the built-in `GITHUB_TOKEN` starts no new run, so the PR's head commit would have no checks. Until the secret exists, the job still passes. It lists the changed screens in the CI report, uploads them as the `changed-screens` artifact, and warns that it didn't push.

### Production

**Live:** https://rota-ready.onrender.com. **API docs:** [Scalar at `/api/docs`](https://rota-ready.onrender.com/api/docs), from the OpenAPI 3.1 document at [`/api/openapi.json`](https://rota-ready.onrender.com/api/openapi.json) (ADR-0020). Only the endpoints converted to contracts are listed so far.

The API sleeps after 15 minutes without traffic, so the first request after a quiet spell takes about a minute. While the API wakes, the web app shows "This is taking longer than usual" after 5 seconds. It waits up to 90 seconds before it says it can't reach the API. The web app behaves the same on any Plan and in dev, and never calls the API just to keep it awake.

Merging to `main` runs CI, then the `deploy` job ([ADR-0006](docs/adr/0006-hosting-on-render-with-migrations-from-github-actions.md)):

1. It applies the Prisma migrations to the production database.
2. It deploys the API at that exact commit and waits until it's live.
3. It does the same for the web app.

The job fails if a Render deploy fails. Each layer goes live before the one above it. So every migration must work with the API that's already running, and every API change must work with the web app that's already running. Both Render services track `main`.

The Supabase project has the Data API and "Automatically expose new tables" turned off, and uses asymmetric (ES256) JWT signing keys. Supabase has no setting that turns RLS on for tables created by migrations, so the security baseline migration's event trigger does it.

#### Secrets and variables

Secrets live in the hosts' secret stores, never in the repo.

| Where | Name | What it is |
| --- | --- | --- |
| GitHub `production` environment | `DATABASE_URL` | Supabase session pooler connection string (port 5432), used for migrations |
| GitHub `production` environment | `RENDER_API_DEPLOY_HOOK` | Deploy hook URL of the `rota-ready-api` service |
| GitHub `production` environment | `RENDER_WEB_DEPLOY_HOOK` | Deploy hook URL of the `rota-ready` static site |
| GitHub `production` environment | `RENDER_API_KEY` | Render API key with read access to deploys, used to wait for each deploy to go live |
| GitHub `production` environment (variable, not secret) | `RENDER_API_SERVICE_ID`, `RENDER_WEB_SERVICE_ID` | The `srv-…` IDs of `rota-ready-api` and `rota-ready` |
| GitHub repository Actions secret | `SCREENS_PUSH_TOKEN` | Fine-grained personal access token, this repository only, Contents read and write, that commits changed key screens to PR branches ([Key screens](#key-screens)). Make or renew it with `bash .github/scripts/screens-token-wizard.sh` |
| GitHub repository Actions variable | `SCREENS_PUSH_TOKEN_EXPIRES` | That token's expiry date (`YYYY-MM-DD`). CI warns from 14 days before |
| Render `rota-ready-api` | `DATABASE_URL` | Same session pooler connection string |
| Render `rota-ready-api` | `SUPABASE_URL` | `https://<project-ref>.supabase.co`. The API checks tokens against its JWKS |
| Render `rota-ready-api` | `STAFF_LINK_KEY` | 32 random bytes, base64 (`openssl rand -base64 32`), that encrypt stored Staff Link tokens ([ADR-0002](docs/adr/0002-staff-link-tokens-hashed-and-encrypted.md)). The API won't start without it, and losing it means regenerating every Staff Link |
| Render `rota-ready` | `VITE_SUPABASE_URL` | Same Supabase URL, built into the web app |
| Render `rota-ready` | `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (`sb_publishable_…`), safe to ship to browsers |
| Render `rota-ready-api` | `SMTP_URL` | Resend's SMTP endpoint with the API key as the password: `smtps://resend:<api-key>@smtp.resend.com:2465`. Use port 2465, because Render's free plan blocks outbound 25, 465 and 587, so sends on those ports time out and show as Failed |
| Render `rota-ready-api` | `EMAIL_FROM` | `Rota Ready <onboarding@resend.dev>`, Resend's test sender, until a domain is verified in Resend. It only delivers to the Resend account's own address, so emails to anyone else show as Failed |
| Render `rota-ready-api` | `WEB_URL` | `https://rota-ready.onrender.com`, the base of the Staff Links in emails |
| Render `rota-ready-api` | `ANTHROPIC_API_KEY` | Optional. A Claude Console API key for Ask about this week ([ADR-0012](docs/adr/0012-ask-about-this-week-streams-over-sse-from-an-injected-model.md)). Without it the feature is off for every Venue. Set a monthly spend limit in the Console |
| Render `rota-ready-api` | `DRAFT_ENABLED`, `DRAFT_MODEL` | Optional. Draft with AI is off unless `DRAFT_ENABLED` is `true`, and it also needs `ANTHROPIC_API_KEY` and a Preview Venue. Keep it unset in production. `DRAFT_MODEL` defaults to `claude-sonnet-5-5` ([ADR-0015](docs/adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md)) |
| Render `rota-ready-api` | `DRAFT_PER_MONTH`, `DRAFT_PER_10_MINUTES` | Optional. How many drafts a Venue may start in a calendar month (in its time zone), and a User in a rolling 10 minutes. Default to `20` and `5`. A Retry that carries on a stopped or failed draft does not use a monthly draft but counts towards the 10 minutes. The 10-minute count is held in memory, so it resets on each deploy ([ADR-0015](docs/adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md)) |
| Render `rota-ready-api` | `ASK_MODEL`, `ASK_MAX_TOKENS` | Optional. Default to `claude-haiku-5-5` and `400` |
| Render `rota-ready-api` | `ASK_QUESTIONS_PER_10_MINUTES`, `ASK_QUESTIONS_PER_DAY` | Optional. Each User's limit on questions, in a rolling 10 minutes and 24 hours. Default to `10` and `50`. Held in memory, so they reset on each deploy |

#### Production auth and email settings

Rota Ready is a free proof of concept, with no paid Supabase plan, no domain and no paid email service. These settings live in the Supabase and Render dashboards, where no agent can see them, so keep this table current when one changes. A change that only works with one of these settings changed, or with a paid service added, needs the project owner's approval first.

| Setting | Value | What it means |
| --- | --- | --- |
| Email confirmation (Supabase: Authentication → Sign In / Providers → Email → Confirm email) | Off | A new User is logged in straight away, with no email. Signing up with an email that already belongs to a User shows an error, which reveals that the User exists (#38) |
| Phone confirmation (Supabase: Authentication → Sign In / Providers → Phone → Confirm phone) | Not checked | Measured locally (#38): Supabase only stops revealing existing Users at sign-up when this and email confirmation are both on, even with SMS off. Locally it's `[auth.sms] enable_confirmations` in `supabase/config.toml` |
| Auth email sender (Supabase: Authentication → Emails → SMTP Settings) | Supabase's built-in sender | As far as we know, it only reaches the project's team members and is rate-limited, so Supabase's own emails, such as sign-up confirmation, can't reach real Users. A real sender needs a verified domain |
| App email sender (Render `rota-ready-api`: `SMTP_URL`, `EMAIL_FROM`) | Resend's test sender, `onboarding@resend.dev` | Only Pro Venues send emails (#134), and no Venue can become Pro yet. Pro's Publish and Send Updates emails would only reach the Resend account's own address (see `EMAIL_FROM` above) |
| Site URL (Supabase: Authentication → URL Configuration) | `https://rota-ready.onrender.com` | Where links in Supabase's auth emails point |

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

### Lessons from the first attempt

The first version had 100% test coverage and still had serious bugs, because the tests mocked out the parts where the bugs were. In the worst one, the API treated a valid login as permission to see _any_ venue's data. The mocks agreed with the code, so the tests passed.

This repo is set up so that tests catch that bug:

- **Access is checked in one place.** Every venue route lives under `/api/venues/:venueId/...`, behind a single membership check that returns 404 to anyone who isn't a member ([ADR-0001](docs/adr/0001-venue-membership-and-404-scoping.md)).
- **Tests run the real code.** A single `createApp()` factory builds the API for tests and for production, with no `NODE_ENV` switches. The database, clock, email and auth are passed into `createApp` as dependencies ([ADR-0004](docs/adr/0004-stack.md)), so tests use the same auth and membership checks as production.
- **Review enforces the rule.** Every venue route needs a cross-venue test, and the PR template checks for it.

### What "verified" means

- **Every PR has a "How I verified it" section.** It lists browser steps a reviewer can repeat, plus the automated tests that cover the change.
- **Integration tests hit a real Postgres database.** There is no mocked ORM, and no transaction rollback that hides bugs that show up only when a transaction commits.
- **Nothing fakes the API.** The web app has no MSW and no mocked API client. The only test doubles sit at outside boundaries: the email outbox, the clock and the JWT signing key.
- **Cross-venue 404 tests.** For every venue-scoped route, a member of venue A asks for venue B's data and must get a 404.
- **A Playwright journey that grew with each slice.** The whole owner-and-staff journey runs in CI against the real stack.
- **Screenshots of every journey step.** CI attaches them to each PR as a `journey-screenshots` download, linked from the [CI report](#ci).

### What the tests are for

The tests exist to do these things:

- keep `main` deployable, because merging deploys
- make refactoring safe
- protect the risky rules: tenancy, clock changes, who is notified, and row locks
- show what the user sees
- stay fast and deterministic, with CI under 5 minutes
- make the right place for a new test obvious

[The November 2026 audit](docs/testing-audit-2026-11.md) measured the approach against those goals. [Test seams](#test-seams) lists where each kind of test lives.

### Skills used

- [Matt Pocock's skills](https://github.com/mattpocock/skills): domain modelling, spec writing and ticket breakdown.
- The project's own [`scenario-tests`](.claude/skills/scenario-tests/SKILL.md) skill: `describe("when …")` scenarios, setup in `beforeEach`, and one focused assertion per test.

## Roadmap

The MVP is complete. Here are its tickets in order. Each ends with a check you can click in the browser.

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

The stretch goal is also done:

- [x] [#15](https://github.com/sjblurton/rota-ready/issues/15) Copy last week

The Free Plan finishes the MVP for real Venues. Its tickets are done:

- [x] [#133](https://github.com/sjblurton/rota-ready/issues/133) A landing page with a Free plan and a Pro plan coming soon
- [x] [#134](https://github.com/sjblurton/rota-ready/issues/134) Each Venue has a Plan. Free sends no emails, and Publish and Send Updates list who to tell with a Copy link
- [x] [#135](https://github.com/sjblurton/rota-ready/issues/135) Free allows up to 15 Staff Members per Venue
- [x] [#137](https://github.com/sjblurton/rota-ready/issues/137) An Upgrade to Pro button shows what Pro will offer

These tickets were done after the MVP:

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

- **Paid version.** [The Pro PRD](https://github.com/sjblurton/rota-ready/issues/152), and what needs a paid plan, a domain or an email sender, such as a sign-up that never reveals whether an email already belongs to a User.
- **Product.** One history of what each Staff Member was notified about, the Staff Link page at phone width in the journey, and more.
- **Engineering.** Faster CI, more row-lock tests, lint rules, and list rows built on shadcn's Item.
- **Agent workflow.** Guardrails and skills for the agents that build the app.

Other ideas, not yet ticketed: open (unassigned) Shifts, shift swaps, and availability and time off.

## Author

**Simon Blurton**: [LinkedIn](https://www.linkedin.com/in/simon-blurton)

© Simon Blurton. All rights reserved. The code is public for portfolio purposes only. No licence is granted to use, copy, modify or distribute it.
