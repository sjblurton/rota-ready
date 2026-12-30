<p align="center">
  <img src="apps/web/public/favicon.svg" alt="The Rota Ready logo: a deep teal rounded square with three staggered white bars, one of them ending in a light teal bar" width="72">
</p>

# Rota Ready

**Weekly staff rotas for UK pubs and restaurants.** Owners build the week, and staff see their shifts on a private link.

[![CI](https://github.com/sjblurton/rota-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/sjblurton/rota-ready/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live_demo-rotaready.dev-brightgreen)](https://rotaready.dev)
[![Projects board](https://img.shields.io/badge/board-Rota_Ready_MVP-blue)](https://github.com/users/sjblurton/projects/1)
[![Future work](https://img.shields.io/badge/board-future_work-blueviolet)](https://github.com/users/sjblurton/projects/2)
[![PRD](https://img.shields.io/badge/PRD-%231-informational)](https://github.com/sjblurton/rota-ready/issues/1)
[![Pro PRD](https://img.shields.io/badge/Pro_PRD-%23152-informational)](https://github.com/sjblurton/rota-ready/issues/152)
[![Draft PRD](https://img.shields.io/badge/Draft_PRD-%23188-informational)](https://github.com/sjblurton/rota-ready/issues/188)
[![API docs](https://img.shields.io/badge/API_docs-Scalar-orange)](https://rotaready.dev/api/docs)

Built by a former head chef who wrote the kitchen's rota with pen and paper.

This is a personal project, and it doesn't take pull requests from outside.

This README has these sections, in the order a new reader needs them:

- [What it is](#what-it-is): screenshots, the Plans, Draft with AI and the Operator page.
- [Getting started](#getting-started): run the app on your machine and sign in to a busy Venue.
- [How-to guides](#how-to-guides): tasks you do while you work on the app.
- [Reference](#reference): commands, stack, layout, decisions and tests, with links to CI and production.
- [How it's built](#how-its-built): the workflow and the testing choices behind it.
- [Roadmap](#roadmap): what is done and what comes next.

## What it is

<p align="center">
  <img src="docs/images/rota-grid.webp" alt="The Owner's Rota grid for The Red Lion's Kitchen on a computer: this Week's Shifts by Staff Member and day, each marked Seen, Not seen or No reply, one Shift marked Removed and one New, Today highlighted and Monday closed" width="600">
  <img src="docs/images/rota-phone.webp" alt="The same Rota on a phone: all seven days across the screen, each Staff Member's name and Hours above their Shifts, a tick or a crossed-out speech bubble on each Shift, a removed Shift struck through, and More and Send Updates at the bottom" width="200">
  <br>
  <em>The Owner builds and Publishes the Week, one Department at a time, on a computer or a phone, and sees each Staff Member's answer</em>
</p>

On a phone the whole Week still fits across the screen. A small mark on each Shift replaces the words Seen, Not seen and No reply, and tapping a Shift or a name opens it full screen.

<p align="center">
  <img src="docs/images/edit-shift-phone.webp" alt="Edit Shift filling a phone screen, with a back arrow: whether the Shift has been seen, then Staff Member, Day, Role, Start and End, with Add another Shift, Delete Shift and Save changes at the bottom" width="260">
  <img src="docs/images/tapped-name-phone.webp" alt="A Staff Member's details filling a phone screen after tapping their name: which recent weekends and big days they worked, and their Shifts that Week, each with an Edit button" width="260">
  <br>
  <em>Tap a Shift to edit it, or a name to see the weekends and big days that person has worked</em>
</p>

<p align="center">
  <img src="docs/images/staff-tab.webp" alt="The Staff tab: each Staff Member with their Roles by Department, their target and maximum weekly Hours, and the dates they're Unavailable" width="600">
  <img src="docs/images/staff-link-phone.webp" alt="Sam's Staff Link on a phone: their upcoming Shifts, each with an Ask for cover button, and a Seen all button pinned to the bottom of the screen" width="200">
  <br>
  <em>The Staff tab holds Roles, Hours and Unavailable dates, and Sam marks Shifts Seen from their Staff Link</em>
</p>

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

[The landing page](https://rotaready.dev) offers two Plans:

- **Free** is the working app today. It has one Venue, up to 15 Staff Members who aren't archived, weekly Rotas, Publish, Send Updates and Copy Last Week. Staff Members mark Shifts Seen, or ask for cover, from their Staff Link. On Free, Rota Ready sends Staff Members nothing. Publish and Send Updates list each Staff Member to tell, with a **Copy link** button. Send Updates also lists what changed.
- **Pro** is coming soon. Rota Ready emails each Staff Member their Staff Link and what changed, sends an email Reminder the day before each Shift, and allows unlimited Staff Members. Texts are optional, paid per text up to a monthly limit the Owner sets. More than one Venue, and Managers, come in a later version.

<p align="center">
  <img src="docs/images/send-updates.webp" alt="The Updates dialog on Free after Send Updates, with a Message the group button above two Staff Members with a removed, a new and a changed Shift, each with Copy link and Open, and WhatsApp or Choose in WhatsApp" width="420">
  <br>
  <em>On Free, Send Updates writes the group message for you, then lists what changed for each person, with their Staff Link to send</em>
</p>

### Draft with AI

On a Venue on the Preview Plan, the Owner can have Claude fill one Department's Draft Week, with optional instructions such as "Friday will be about a third busier". Claude proposes Shifts one at a time. Rota Ready checks each one against the database as it arrives, then saves it or skips it and says why. Each saved Shift shows on the grid straight away, marked **Drafted by AI** until the Owner edits it or Publishes.

<p align="center">
  <img src="docs/images/draft-with-ai.gif" alt="The Draft with AI panel above an empty Draft Week: the Owner selects Draft, two Shifts appear one by one on Dan Price's row, each marked Drafted by AI, and the panel says 2 Shifts added and 1 skipped" width="800">
  <br>
  <em>Draft with AI: each Shift shows on the grid once it passes the checks. Recorded against the test stub, not Claude</em>
</p>

Draft with AI can't break these rules. The prompt states them, and code checks every proposal against them:

- no overlap with the Staff Member's other Shifts, in any Department
- nothing while they are Unavailable
- nothing over their Maximum Hours for the Week
- 11 hours' rest between working days
- nothing on a closed day, or past the day's close plus Close-down Time
- only Roles they can work

It never Publishes, edits or deletes a Shift. It only adds Shifts that passed the checks, so the Owner reviews the Week before Publishing. By default each Venue gets 20 drafts a month, and each User 5 every 10 minutes. It is off in production ([ADR-0015](docs/adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md), [PRD #188](https://github.com/sjblurton/rota-ready/issues/188)). To try it locally, see [Put a Venue on Pro or Preview](#put-a-venue-on-pro-or-preview), and to read what Claude was sent and answered, see [Read the Claude API calls](#read-the-claude-api-calls).

### Usage and errors

Rota Ready records how it is used and the errors people hit in its own Postgres database, with no third-party service and no analytics script. The Operator, whoever's email is in `OPERATOR_EMAILS`, reads them on one page, `/operator`, and can mute an error that is only noise. The first time an error group appears, every address in `OPERATOR_EMAILS` gets one email (at most five an hour). Everyone else gets a 404.

- **Usage** is a page view or a named event. A page view records the screen as its route pattern, such as `/venues/:venueId/rota/:weekStart`, never the IDs in it. Named events come from one closed list in `packages/shared`, each with its own schema, so free text can't be logged by accident. A record holds the Venue, the User, the Plan and the time, and never a name, an email or anything typed.
- **Errors** are crashes, 5xx responses and network failures from the browser and the Staff Link pages, plus the API's own 5xx errors. They are grouped by message and screen, with a count, first seen and last seen. The API maps a browser stack through the build's source map when it saves it, so the Operator reads the source file and line instead of a minified bundle.
- **Kept for 90 days.** Each save also deletes a small batch of older rows, because Render's free plan has no scheduled jobs.

<p align="center">
  <img src="docs/images/operator-errors.webp" alt="The Operator page's Errors section: four error groups from the browser, a Staff Link page and the API, each with its screen, count, first and last seen, and a View button" width="860">
  <br>
  <em>Errors, grouped by message and screen</em>
</p>

<p align="center">
  <img src="docs/images/operator-error-stack.webp" alt="An opened error: the stack mapped to source files such as shift-cell.tsx, and its latest occurrences with the app version and browser" width="520">
  <br>
  <em>An opened error, with its stack mapped back to the source</em>
</p>

<p align="center">
  <img src="docs/images/operator-usage.webp" alt="The Operator page's Usage section: the four named events and the busiest screens, each counted over the last 7 and 30 days" width="860">
  <br>
  <em>Usage: named events and the busiest screens</em>
</p>

<p align="center">
  <img src="docs/images/operator-venues.webp" alt="The Operator page's Venues section: The Red Lion with its Plan, when it was last active and its events in the last 30 days" width="860">
  <br>
  <em>Venues, with each one's activity</em>
</p>

The data in these screenshots is fake: the dev seed adds 144 usage records and four error groups to The Red Lion. To see them yourself, put `OPERATOR_EMAILS=dev@seeded.com` in `.env`, restart the API, run `pnpm dev:seed`, and open http://localhost:5173/operator. The design and the alternatives it beat are in [ADR-0022](docs/adr/0022-usage-and-errors-recorded-in-our-own-postgres.md).

### A proof of concept

Nothing is for sale yet. The only paid service is the Claude API behind Draft with AI, capped by a monthly spend limit. [The Pro PRD](https://github.com/sjblurton/rota-ready/issues/152) plans the paid version: what Pro includes, pricing and texts, Stripe, Twilio and Resend, what has to be in place first, and the break-even point. The PRD came out of a [map of eight decisions](https://github.com/sjblurton/rota-ready/issues/140), which includes research into SMS, payment providers and running costs.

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

2. Install the dependencies. This step also generates the Prisma client, and sets up a commit hook that lints the files you stage and refuses the commit on a lint problem.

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

   The seed prints `Seeded dev@seeded.com (password: seeded)`, then starts the web app and the API. Once both answer, a block with each seeded email, the password and the web address is the last thing printed. It refuses to start if something is already running at the web address or the API's port (`WEB_URL`, `PORT`); `pnpm db:seed` still works while the app runs. The web app is on http://localhost:5173 and the API is on http://localhost:3000. To start the app without seeding, run `pnpm dev`. Plain `pnpm dev` never changes data.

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
  - This Week is Published with Seen, Needs cover and Not seen Shifts, plus a Changed Shift and a Removed one.
  - Next Week is Published and unanswered.
  - The Week after that is a Draft with a Special Day.
- 8 more Published Weeks before last Week. They vary the pattern: quiet Mondays and Tuesdays, busy Fridays and Saturdays, rotating days off, a swap, and a Shift in another Role.
- Last year's Christmas Week, Published with Christmas Day closed and everyone in on Christmas Eve and Boxing Day.
- A Special Day that follows the Christmas Day Bank Holiday and closes the Venue every year.
- Liam on Holiday for the first Christmas Week after the Draft. That Week is this year's, unless the seed runs from mid-December.

### Sign up as a new Owner

1. Open http://localhost:5173 and choose **Start free** or **Sign up**.
2. Create an account. Rota Ready shows **Check your email**, and the confirmation email lands in the local inbox, [Mailpit](#read-the-emails-the-app-sends). Open its link: it signs you in and asks for your Venue's name and timezone. Your email address appears in the header.
3. To see the other paths, choose **Resend the email** (the earlier link stops working), open a link twice (the second shows **That link has expired**, with a form for a new one), or log in before confirming (**Confirm your email first**).
4. To reset a password, log out and choose **Forgot password?** on Log in. The email lands in Mailpit too. A stack started before `supabase/templates/recovery.html` existed sends Supabase's own wording until you run `pnpm db:stop` and `pnpm db:start`.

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

Local sign-up sends a confirmation email (`enable_confirmations` in `supabase/config.toml`). Venues are on Free, and Free sends no emails. To see the app's emails, [put a Venue on Pro](#put-a-venue-on-pro-or-preview).

The seeded Owners (`pnpm dev:seed`) and the journey's Owners are created already confirmed, through Supabase's admin API with the local service key from `supabase status`, so they log in without an email.

## How-to guides

### Reseed the busy Venue

`pnpm dev:seed` rebuilds The Red Lion for `dev@seeded.com`, then starts `pnpm dev` and prints the login block once the API and the web app answer. Plain `pnpm dev` prints no login. To rebuild it without starting the app, run `pnpm db:seed`.

The seed also makes `manager@seeded.com` (password `seeded`) a Manager of The Red Lion. A Manager can read Published Rotas and change nothing. They have Can view on the first Department only. The Venue is on Preview, which includes Managers, so logging in as them shows that Department's Published Rotas with no plan change. To see the page that says Managers are part of Pro, [put it on Free](#put-a-venue-on-pro-or-preview) and log in again.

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
3. Before the PR leaves draft, delete the file, so `main` keeps none. A tester brings it back with `git restore --source=<commit that has it> -- apps/api/src/dev-seed/tickets/<issue>.ts`.

The seed also builds that Venue for `<issue>@seeded.com`, password `seeded`. It clears only that User's Venue first.

### Run the tests

1. Make sure `.env` exists and local Supabase is running (`pnpm db:start`).
2. Run the unit and integration tests in every package:

   ```sh
   pnpm test
   ```

To see V8 coverage as well, run `pnpm test:coverage`. It covers the API and the packages; the web app's coverage comes from the journey in CI.

### Run the journey

The journey is the Playwright suite in `apps/web/e2e/`. It runs against the real stack and needs local Supabase.

1. Before the first run, install Chromium:

   ```sh
   pnpm --filter @rota-ready/web exec playwright install chromium
   ```

2. Run the journey on its own servers and its own database:

   ```sh
   pnpm --filter @rota-ready/web e2e
   ```

`e2e` never tests dev servers already running from another branch, and it never changes the dev database. A bare `pnpm exec playwright test` does the same, and `e2e:isolated` is another name for it. Two worktrees can run it at the same time, but on an 8-core machine they slow each other down until tests time out. Put `pnpm in-turn` in front of each run, and the second waits for the first to finish. `in-turn` refuses a run that names no test file, because CI runs the whole suite. `pnpm in-turn --full <command>` runs it anyway.

To use the dev ports and the dev database on purpose, run `pnpm --filter @rota-ready/web e2e:dev-servers`. Outside CI, it reuses dev servers that are already running, and the journey's Venues stay in the dev database.

To save a screenshot after every step, add `E2E_SCREENSHOTS=<dir>` to either command.

To record a GIF of chosen steps, call `startGif` from `apps/web/e2e/record-gif.ts` before them, make each action with its `press` or `type`, and call `stop` after them (in a `when`, start it in `beforeAll` and stop it in `afterAll`), then run `pnpm pr:gif <dir> e2e/<file>.e2e.ts`. It writes `<dir>/<name>.gif` with a dot where the pointer or tap is, and prints its size and length. Without `pnpm pr:gif`, CI included, the steps run at full speed and nothing is recorded.

To reproduce one CI shard locally, add `--shard=1/2` to `e2e`.

### Run the journey against production builds

CI runs the journey against the production builds. To do the same locally:

1. Move any `.env.production` aside. `pnpm build` reads it, so the build would call hosted Supabase, and the `sign-up-and-venue` journey would fail.
2. Build with the pseudo-locale on:

   ```sh
   VITE_PSEUDO_LOCALE=true pnpm build
   ```

3. Run the journey on the builds:

   ```sh
   E2E_BUILDS=true pnpm --filter @rota-ready/web e2e
   ```

The journey serves whatever `dist` holds, so build again after every change.

### Check the key screens

The key screens are about 20 committed PNGs in `apps/web/e2e/__screens__/` ([Key screens](docs/testing-and-ci.md#key-screens) describes them). CI takes them on its own runner, so use local runs only to compare.

- To compare locally, run `pnpm --filter @rota-ready/web screens`. Any difference shows in `apps/web/test-results/`.
- To rewrite a PNG on purpose, add `--update-snapshots=changed`. CI rewrites it again on the PR if your machine draws it differently.
- To add a screen, add a step with `toHaveScreenshot('<screen>.png')` to `apps/web/e2e/key-screens.screens.ts` and push. CI commits the new PNG.
- To remove a screen, delete its step and its PNG.
- To review a PR's screens, open **Files changed** and look at each PNG under `apps/web/e2e/__screens__/`.

### Retake the README screenshots

Run this in the same PR as any change to a screen shown in this README:

```sh
pnpm screenshots
```

It seeds the busy Venue into a database of its own, on its own servers, so the dev database stays as it is. It saves each screen to `docs/images/` as WebP, and records Draft with AI filling an empty Draft Week as a GIF, answered by the journey's Anthropic stub, so it costs nothing. The phone pictures come from the same run, in a 390 by 844 pixel window. It fails if any image is 200 KB or more.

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
- To try Draft with AI, set `plan` to `'preview'`. Preview includes everything Pro does (emails to Staff Members, Managers), so on Preview a Venue's Staff Members are emailed too:

  ```sql
  UPDATE venues SET plan = 'preview' WHERE id = '<venue-id>';
  ```

- To try [Draft with AI](#draft-with-ai) as well, also set `DRAFT_ENABLED=true` in your `.env`, restart the API, run `pnpm dev:seed`, sign in as `dev@seeded.com` / `seeded`, and open a Draft Week that has not started. The button sits next to Copy Last Week. It calls the real Claude API and costs money, so use a Console key with a spend limit, then run `pnpm --filter @rota-ready/api draft:cost` to see what each draft cost.

To turn the feature off again, set `plan` back to `'free'`.

### Read the Claude API calls

To see what Draft with AI sent to Claude and what came back, put a logging proxy between the API and the Claude API. It never writes headers, so your API key can't reach the log. It refuses to start with `NODE_ENV=production`.

1. Start the proxy in its own terminal. It listens on `127.0.0.1:8787` (`--port <port>` changes that) and appends each request and reply body to `.claude-log/calls.jsonl`, which git ignores:

   ```sh
   pnpm dev:claude-log
   ```

2. In `.env`, uncomment `ANTHROPIC_BASE_URL=http://127.0.0.1:8787` and restart the API. Draft with AI still fills the Week Shift by Shift, because the proxy passes the stream on as it arrives.
3. Draft a Week as in [Put a Venue on Pro or Preview](#put-a-venue-on-pro-or-preview).
4. Read the log. Each draft prints its Venue, Department, Week and instruction, every `propose_shift` call with its result (Added, or why it was skipped), Claude's final reply and the tokens used. `--last <n>` keeps the last `n` drafts. Calls that aren't a draft print one line and no detail.

   ```sh
   pnpm dev:claude-log read --last 1
   ```

5. Comment out `ANTHROPIC_BASE_URL` again and stop the proxy. The log holds Staff Member names, so use it with dev seed data only, and delete `.claude-log/` when you're done.

### Test a PR on your phone

`pnpm phone-test <pr>` puts a PR's dev app on a web address you can open on your phone, at home or away. It makes a copy of the PR's branch beside this checkout, a database of its own (`rota_ready_phone_<pr>`, seeded like `pnpm db:seed`), and the API and web app on free ports, so it runs beside your own copy of the app and never touches your dev Venue. It prints the link and the seeded sign-in.

One address serves everything. A small proxy sends `/auth/v1` to the local Supabase sign-in service and everything else to the web app, so a phone needs nothing from your computer but that address. It works for any PR, because it doesn't depend on the PR's own `vite.config.ts`.

The proxy sends `Cache-Control: no-store` on every response and clears the browser's cache on its first page load, so a phone that opened an earlier PR at the same address never shows its old files. See `docs/phone-testing.md`.

It only runs against the local database and the local sign-in service. If `DATABASE_URL` or `SUPABASE_URL` points anywhere else, it stops.

**Through a Cloudflare Tunnel (the default).** The link is a subdomain of your own domain, behind Cloudflare Access, so only your email can open it. The seeded password is in this public repo and Draft with AI can spend money, so the command never opens the tunnel unprotected:

1. It starts the tunnel with a placeholder behind it that serves nothing.
2. From outside, with no sign-in, it asks for `/`, `/api/health` and `/auth/v1/health`. Each must be sent to the Cloudflare Access login.
3. Only then does it start the app. Any other answer, a timeout included, closes the tunnel, says why and exits with an error.

The one-off setup needs your Cloudflare account. Run `pnpm phone-test:setup` and follow it: it installs nothing for you, but walks you through `cloudflared tunnel login`, a tunnel of its own, the subdomain, and the Access application with one Allow rule for your email. It saves `PHONE_TEST_HOSTNAME`, `PHONE_TEST_TUNNEL` and `PHONE_TEST_CREDENTIALS_FILE` to `.env`. See `.env.example`.

**On the home Wi-Fi.** `pnpm phone-test <pr> --wifi` gives a link on your computer's home network address, with no tunnel and no Access. Anyone on that network can open it, so use it only at home. `PHONE_TEST_WIFI_ADDRESS` picks the address when the command finds the wrong one.

The copy reaches no outside service except gov.uk's public Bank Holiday list, whatever `.env` says. The command forces `DRAFT_ENABLED=false` and empties `ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL`, so nothing spends money on Claude. It sends email (`SMTP_URL`) to the local Supabase mail inbox. The gov.uk list is a public read-only request that sends nothing of ours, so it is left on. The database and the sign-in service must be local, or it refuses to start. After the servers are up, it checks that each port is answered by a process it started, and stops if not.

**Stop it.** `pnpm phone-test:stop <pr>` stops the processes the start command recorded, removes the PR's copy and drops its database. It stops a process only when its id and its start time, read from `/proc`, still match the record, and it stops the whole process group, with a forced stop for anything that ignores the first one. If an id now belongs to something else, it touches nothing, keeps the record, the copy and the database, and exits with an error. After a restart it treats the old processes as gone. If you are sure the old process is gone, `pnpm phone-test:stop <pr> --forget` leaves that process alone and finishes the cleanup. The record and logs are in `~/.local/state/rota-ready-phone-test/`, outside the repo. The computer has to stay on and awake while you test.

`docs/phone-testing.md` is the page an agent follows to send you the link.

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
| `pnpm db:start` | Starts the local Supabase stack (Postgres, Auth, the Mailpit inbox and Studio) in Docker. Studio, at http://127.0.0.1:54323, shows the database's tables. `pnpm dev` warns when `supabase/config.toml` or an email template has changed since. |
| `pnpm db:stop` | Stops the local Supabase stack. |
| `pnpm db:migrate` | Applies the Prisma migrations to the local database. |
| `pnpm db:seed [<issue>]` | Rebuilds the busy Venue for `dev@seeded.com`, and a ticket seed's Venue for `<issue>@seeded.com`, password `seeded`, without starting the app. Local databases only. |
| `pnpm db:reset` | Wipes the local database, including Users and logins, and applies the Prisma migrations again. |
| `pnpm --filter @rota-ready/api db:migration --name <name>` | Creates a new migration from changes to `apps/api/prisma/schema.prisma`. |
| `pnpm db:check-migrations` | Applies the migrations to a throwaway database and fails if they don't produce exactly `apps/api/prisma/schema.prisma`. Needs local Supabase running. Never touches the dev database's data. |
| `pnpm lint:migrations` | Checks that each new migration runs in a transaction, and lints it with squawk. |
| `pnpm test:migrations` | Runs `main`'s API tests against this branch's migrations. |
| `pnpm test` | Unit and integration tests (Vitest) in every package. Needs `.env` and the local Supabase stack running. |
| `pnpm test:coverage` | The same tests with V8 coverage, written to each package's `coverage/`, except the web app, which has no Vitest coverage: the journey measures it (see `docs/testing-and-ci.md`, **Journey coverage**). The figures count every source file, including ones no test loads. |
| `pnpm --filter @rota-ready/web e2e` | The Playwright journey against the real stack, on its own servers and its own database. `e2e:isolated` is the same. With `E2E_BUILDS=true`, it starts the production builds instead, as CI does. Needs the local Supabase stack. |
| `pnpm --filter @rota-ready/web e2e:dev-servers` | The journey on the dev servers and the dev database. Use it on purpose only. |
| `pnpm --filter @rota-ready/web screens` | Takes the key screens on their own servers and database, as `e2e` does, and compares each with its committed PNG in `apps/web/e2e/__screens__/`. Never rewrites a PNG unless you add `--update-snapshots=changed`. |
| `pnpm screenshots` | Seeds the busy Venue into a database of its own on its own servers, as `e2e` does, then saves the README's and landing page's screenshots to `docs/images/` as WebP, and the Draft with AI GIF. Fails if any image is 200 KB or more. |
| `pnpm lint` | ESLint, type-aware, including the React Compiler rules and the repo's own `code-style` rules, with warnings treated as errors. A suppression count left too high passes here and fails `pnpm lint:changed`. Then `pnpm check:structure`. |
| `pnpm lint:changed` | The same ESLint rules on only the files changed since `origin/main`, uncommitted and new ones included. |
| `pnpm lint:prune <files>` | Saves the lower count in `eslint-suppressions.json` after you fix an old lint error there. |
| `pnpm lint:suppressions <base>` | Fails when `eslint-suppressions.json` allows more errors than `<base>` does. CI runs it on every PR. |
| `pnpm check:structure` | The web app's file-structure tests (`apps/web/__test__/`): item placement, route file names, shadcn picture samples, theme contrast. They only read files. |
| `pnpm knip` | Fails on a file, export or package nothing uses (`knip.json`). Run `pnpm install` first, so it sees the generated Prisma client. |
| `pnpm format` | Formats the repo with Prettier (`.prettierrc.json`). |
| `pnpm format:check` | Checks the formatting without changing files, as CI's `Formatting` job does on every run. |
| `pnpm check:docs` | Fails on a Markdown link to a missing file or heading, and on a page over its word limit (`docs/developing/writing-pages.md`). CI's `Formatting` job runs it on every PR. |
| `pnpm typecheck` | TypeScript in every package. |
| `pnpm build` | Production builds of the web app and the API. |
| `pnpm --filter @rota-ready/api start` | Runs the built API, after `pnpm build`. |
| `pnpm in-turn <command>` | Runs a heavy test command, such as the journey, once no other checkout on this computer is running one, and leaves two processor threads free. It refuses a whole e2e run unless `--full` comes before the command. |
| `pnpm wt <dir> [<branch>]` | Adds a worktree at `<dir>`, detached on `origin/<branch>` (default `main`), copies `.env` into it and installs. |
| `pnpm wt:done <dir>` | Removes the worktree once everything in it is committed and pushed. |
| `pnpm phone-test <pr> [--wifi]` | Opens a PR's dev app on a link for your phone, through a Cloudflare Tunnel behind Cloudflare Access, or on the home Wi-Fi with `--wifi`. See [Test a PR on your phone](#test-a-pr-on-your-phone). |
| `pnpm phone-test:stop <pr> [--forget]` | Stops what `pnpm phone-test` started for the PR, removes its copy and drops its database. |
| `pnpm phone-test:setup` | Walks you through the one-off Cloudflare setup for the tunnel. |
| `pnpm ci:wait <pr>` | Waits for CI on a PR's head commit (or `--main` for `main`), then prints every check and fails if any failed. With `--main` it reads only the runs of `ci.yml`, which includes the deploys, so Dependabot's update runs don't count. |
| `pnpm pr:shot <pr> <png\|gif>...` | Commits screenshots and GIFs to the permanent `pr-screenshots` branch and prints an image line for each, for a PR body. |
| `pnpm pr:gif <dir> <journey file>` | Runs a journey and writes a GIF of each `startGif` recording in it to `<dir>`. |
| `pnpm board [<issue>]` | Reads and edits the project board over REST: one ticket, one Status (`pnpm board Todo`) or everything; `set`, `add` and `move` change it. |
| `pnpm pr:wait [<pr>]` | Waits until a PR is merged, or any open PR when none is named, then lists the PRs still open. |
| `pnpm pr:activity <since>` | Waits until a PR is merged or closed, or you comment on or review one, then prints it. That includes a line comment saved in a review you haven't sent, printed once. `--unsent` lists the unsent ones and exits. Skips Claude's own comments. `<since>` is a UTC time such as `2026-12-21T16:56:00Z`. |
| `pnpm prove-red <file> <old> <new> -- <command>` | Breaks one line, runs the command to show a test goes red, then puts the file back. |
| `pnpm test:scripts`, `pnpm test:hooks` | Tests for the CI scripts in `.github/scripts/` and the agent hooks in `.claude/hooks/`. |
| `pnpm test:file-times` | Fails when a test file you changed runs far over its run's median, as CI does. Pass the base ref (`origin/main`) to say what you changed; without one every file only warns. |
| `pnpm dev:claude-log`, `pnpm dev:claude-log read [--last <n>]` | Logs the Claude API calls the API makes to `.claude-log/`, and prints the logged drafts readably. See [Read the Claude API calls](#read-the-claude-api-calls). |
| `pnpm --filter @rota-ready/api draft:cost` | Lists what each Draft with AI run cost, from the tokens it used. |
| `pnpm dev:draft-fairness [--runs <n>]` | Drafts for a made-up unfair history and prints how fairly Draft with AI shared the work. It calls the real Claude API unless you pass `--scripted` (`AGENTS.md`, *AI features*). |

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
    src/routes/        One folder per glossary area, with one router per feature and a private folder per endpoint for its controller, service and data layers, with `__test__/` for whole-endpoint tests and layer helper folders inside (ADR-0024)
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
  shared/              Zod schemas and pure domain logic used by both apps, in subject folders under src/ (ADR-0025)
  tsconfig/            TypeScript presets: base, node and react
  vitest-config/       The Vitest preset: test report and coverage summary
docs/
  adr/                 Architecture decision records
  agents/              Configuration for the agent skills
  building-ui.md       How components are composed from shadcn/ui
  dependency-updates.md Dependabot, the weekly audit and what the Owner does with them
  help-pages.md        Rules for the in-app help pages
  production.md        Hosting, deploys, secrets and production settings
  testing-and-ci.md    Test databases, CI jobs and key screens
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
- [ADR-0010](docs/adr/0010-api-feature-folders-with-layers.md): `apps/api` code is split into router, controller, service and data layers, with lint enforcing the imports between them.
- [ADR-0027](docs/adr/0027-comments-are-a-last-resort-that-review-challenges.md): comments are a last resort. Names, structure and tests carry the meaning, and review challenges each comment.
- [ADR-0012](docs/adr/0012-ask-about-this-week-streams-over-sse-from-an-injected-model.md): Ask about this week, now removed, streamed its answer as server-sent events over a POST, from a model passed into `createApp`. Draft with AI keeps those parts.
- [ADR-0013](docs/adr/0013-departments-split-a-venue-into-rotas.md): a Venue is split into Departments, each with its own Rota, and every Venue has at least one.
- [ADR-0014](docs/adr/0014-colour-palette-a-with-aa-contrast-checked-by-machines.md): six state colours from palette A, never used alone, with every pair checked for WCAG AA contrast.
- [ADR-0015](docs/adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md): Draft with AI proposes each Shift through a tool call. Rota Ready checks it against the database when it arrives, then saves it or skips it with reasons.
- [ADR-0016](docs/adr/0016-special-days-set-hours-per-department.md): a Special Day can set each Department's hours on its own.
- [ADR-0018](docs/adr/0018-web-kind-folders-with-one-folder-per-item.md): `apps/web` puts each item in its own folder, inside a kind folder.
- [ADR-0019](docs/adr/0019-api-one-private-folder-per-endpoint.md): in `apps/api`, each endpoint gets a private folder holding its layers and tests.
- [ADR-0020](docs/adr/0020-endpoint-contracts-drive-mounting-parsing-and-docs.md): each endpoint declares a contract that mounts the route, parses its input and builds the OpenAPI document Scalar shows at `/api/docs`.
- [ADR-0021](docs/adr/0021-api-routes-and-modules.md): `apps/api` splits into `routes/` for what the API serves and `modules/` for the domain code routes share.
- [ADR-0022](docs/adr/0022-usage-and-errors-recorded-in-our-own-postgres.md): usage and errors are recorded in our own Postgres, and only the Operator reads them.
- [ADR-0024](docs/adr/0024-api-endpoint-folders-hold-four-files-and-helper-folders.md): an endpoint folder holds its four layer files, `__test__/` for tests of the whole endpoint, and a helper folder per layer, with a unit test beside the file it tests.
- [ADR-0025](docs/adr/0025-shared-source-grouped-by-subject.md): `packages/shared/src` is grouped by subject, with each unit test beside its file.

### Test seams

| Seam | What it covers | Tooling |
| --- | --- | --- |
| HTTP API | Almost all behaviour, including auth failures and cross-venue 404s. The default place for a new test | Vitest against `createApp`, real Postgres (a dedicated test database, truncated before each test) |
| Email | Who was and wasn't emailed on a Pro Venue, and which link they got, and that a Free Venue is sent nothing (#134) | In-memory outbox passed into `createApp` from #11. A test moves the Venue to Pro in the database, since no API does yet |
| Clock | "Upcoming", "has started", "No reply", March and October clock changes | API tests run on a fixed default instant passed into `createApp`. A time scenario sets its own. React and shared tests take instants as input. No test result depends on the day it runs |
| Row locks | Two requests racing on the same Staff Member or Rota | API tests that force the race: a second connection holds the row lock (`holdStaffMemberLock` in `test-app.ts`) until the request is blocked on it. Both the Staff Member lock (#82) and the Rota lock (#113) are covered |
| Shared logic | Week attribution, Shift times across clock changes, date formatting | Vitest unit tests in `packages/shared` |
| End to end | Independent journeys, one per area, through the real stack, on real time, with their Shifts two Weeks ahead so none starts during a run. Each creates its own User and Venue, and sets up through the API what it isn't testing, so the journeys run in parallel and one failure doesn't skip the others. One step per screen or message. Rule variants stay in API tests | Playwright against local Supabase (`apps/web/e2e/*.e2e.ts`), with a screenshot of every step |
| Key screens | About 20 screens a reviewer should see change, each committed as a PNG, so a PR that changes one shows it before and after in **Files changed** | Playwright `toHaveScreenshot` (`apps/web/e2e/key-screens.screens.ts`) against the dev seed's busy Venue, with the browser and the API both fixed at 10:00 UTC on Wednesday 18 November 2026 |
| Migrations | Every new migration is atomic, free of statements known to break the API already running, and passes the base branch's API tests. The migrations together produce exactly `schema.prisma` | CI checks on every PR with migration changes: `pnpm lint:migrations`, then `pnpm test:migrations`. On every run: `pnpm db:check-migrations` (ADR-0006) |

Coverage is information, never a gate. Every PR's CI report comment shows it per package and for the files the PR changed.

### Testing, CI and production

- [Testing and CI](docs/testing-and-ci.md): the test databases, the ports each run uses, the CI jobs and how the key screens are taken and committed.
- [Dependency updates](docs/dependency-updates.md): the weekly Dependabot PRs, the weekly audit, overrides and the settings the Owner turns on.
- [Local Supabase and production](docs/production.md): local and hosted Supabase, how `main` deploys, the secrets and variables, and the production auth and email settings.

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

- **Every PR has a "Test it yourself" section.** It lists browser steps a reviewer can repeat.
- **Integration tests hit a real Postgres database.** There is no mocked ORM, and no transaction rollback that hides bugs that show up only when a transaction commits.
- **Nothing fakes the API.** The web app has no MSW and no mocked API client. The only test doubles sit at outside boundaries: the email outbox, the clock and the JWT signing key.
- **Cross-venue 404 tests.** For every venue-scoped route, a member of venue A asks for venue B's data and must get a 404.
- **A Playwright journey that grew with each slice.** The whole owner-and-staff journey runs in CI against the real stack.
- **Screenshots of every journey step.** CI attaches them to each PR as a `journey-screenshots` download, linked from the [CI report](docs/testing-and-ci.md#ci).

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
- The project's own [`scenario-tests`](.claude/skills/scenario-tests/SKILL.md) skill: `describe("when …")` scenarios with the setup in hooks. API and React tests assert one outcome each; in browser tests, each test does one thing a person would do and checks it.

## Roadmap

The MVP in [the PRD](https://github.com/sjblurton/rota-ready/issues/1) is done. Each of its tickets ended in a check you can click in the browser. These have shipped since:

- **The Free Plan** ([#133](https://github.com/sjblurton/rota-ready/issues/133) to [#137](https://github.com/sjblurton/rota-ready/issues/137)): a landing page, a Plan on each Venue, no emails on Free, and up to 15 Staff Members.
- **Staff availability and hours** ([#182](https://github.com/sjblurton/rota-ready/issues/182)): Unavailable dates and every-week patterns, Target and Maximum Hours, and rest, Unavailable and Maximum Hours warnings on the grid.
- **The usual week** ([#194](https://github.com/sjblurton/rota-ready/issues/194) to [#198](https://github.com/sjblurton/rota-ready/issues/198)): Opening Hours, Close-down Time, Until Close Shifts, Special Days, Bank Holidays from gov.uk and Shift Needs.
- **Departments** ([#270](https://github.com/sjblurton/rota-ready/issues/270)): a Rota per Department, each with its own hours and Roles.
- **Draft with AI** ([#203](https://github.com/sjblurton/rota-ready/issues/203) to [#205](https://github.com/sjblurton/rota-ready/issues/205)), behind an off switch.
- **API contracts** ([#466](https://github.com/sjblurton/rota-ready/issues/466)): each endpoint mounts, parses and documents itself, with Scalar docs at `/api/docs`.
- **A teal brand colour** ([#528](https://github.com/sjblurton/rota-ready/issues/528)), with contrast checked by machine.
- **The Operator page** ([#544](https://github.com/sjblurton/rota-ready/issues/544)): usage and errors, recorded in our own database.
- **Help pages** ([#598](https://github.com/sjblurton/rota-ready/issues/598) to [#606](https://github.com/sjblurton/rota-ready/issues/606)): one short page per task, with screenshots that CI retakes when a screen changes.
- **Staff Members without an email address** ([#628](https://github.com/sjblurton/rota-ready/issues/628)): the Owner copies their Staff Link instead.

### Future work

The [future-work board](https://github.com/users/sjblurton/projects/2) groups what's next by theme:

- **Paid version.** [The Pro PRD](https://github.com/sjblurton/rota-ready/issues/152), and what needs a paid service, such as Stripe or texts. Managers, who run the Departments an Owner gives them, are ticketed in [#638](https://github.com/sjblurton/rota-ready/issues/638) to [#648](https://github.com/sjblurton/rota-ready/issues/648).
- **Product.** One history of what each Staff Member was notified about, the Staff Link page at phone width in the journey, and more.
- **Engineering.** Faster CI, lint rules, and list rows built on shadcn's Item.
- **Agent workflow.** Guardrails and skills for the agents that build the app.

Other ideas, not yet ticketed: open (unassigned) Shifts and shift swaps.

## Author

**Simon Blurton**: [LinkedIn](https://www.linkedin.com/in/simon-blurton)

© Simon Blurton. All rights reserved. The code is public for portfolio purposes only. No licence is granted to use, copy, modify or distribute it.
