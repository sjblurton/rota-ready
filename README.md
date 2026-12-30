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

To run the app on your machine, see [Run it yourself](docs/developing/run-it-yourself.md).

This README has these sections, in the order a new reader needs them:

- [What it is](#what-it-is): screenshots, the Plans, Draft with AI and the Operator page.
- [How-to guides](#how-to-guides): tasks you do while you work on the app.
- [Reference](#reference): commands, stack, layout and decisions, with links to CI and production.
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

The screenshots come from the real app. To take them again, see [Retake the README screenshots](docs/developing/take-screen-pictures.md#retake-the-readme-screenshots).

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

It never Publishes, edits or deletes a Shift. It only adds Shifts that passed the checks, so the Owner reviews the Week before Publishing. By default each Venue gets 20 drafts a month, and each User 5 every 10 minutes. It is off in production ([ADR-0015](docs/adr/0015-draft-with-ai-saves-each-shift-from-a-tool-call.md), [PRD #188](https://github.com/sjblurton/rota-ready/issues/188)). To try it locally and read what Claude was sent and answered, see [Try Draft with AI](docs/developing/draft-with-ai.md).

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

## How-to guides

These have pages of their own:

- [Run it yourself](docs/developing/run-it-yourself.md)
- [Reseed the busy Venue](docs/developing/reseed-the-venue.md)
- [Check the app by hand](docs/developing/check-by-hand.md): emails, Plans, a stopped API and untranslated text
- [Try Draft with AI](docs/developing/draft-with-ai.md)
- [Run the tests](docs/developing/run-the-tests.md) and [the journey](docs/developing/run-the-journey.md)
- [Take pictures of the screens](docs/developing/take-screen-pictures.md): the key screens and the README screenshots
- [Where a test goes](docs/developing/test-seams.md)
- [Change the database](docs/developing/change-the-database.md)
- [Format your code](docs/developing/format-your-code.md), and keep `git blame` useful
- [Test a pull request on your phone](docs/developing/phone-testing.md)

## Reference

- [What the busy Venue holds](docs/developing/busy-venue.md)
- [Commands](docs/developing/commands.md)
- [Where the code lives](docs/developing/code-layout.md): the stack and the folders
- [Decisions](docs/developing/decisions.md): what each ADR decided
- [The project board](docs/developing/project-board.md)

### Testing, CI and production

- [Test databases and ports](docs/developing/test-databases.md): how test runs stay out of each other's way.
- [What CI does](docs/developing/ci.md): each job on a PR, and [how to read the CI report](docs/developing/ci-report.md).
- [Key screens](docs/developing/key-screens.md): how CI takes pictures of the app and commits the changed ones.
- [Dependency updates](docs/developing/dependency-updates.md): the weekly Dependabot PRs, the weekly audit and overrides.
- [Local Supabase and production](docs/developing/production.md): local and hosted Supabase, how `main` deploys, the [secrets and variables, and the production auth and email settings](docs/developing/production-settings.md).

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
- **[What the tests fake](docs/developing/test-seams.md#what-gets-faked).**
- **Cross-venue 404 tests.** For every venue-scoped route, a member of venue A asks for venue B's data and must get a 404.
- **A Playwright journey that grew with each slice.** The whole owner-and-staff journey runs in CI against the real stack.
- **Screenshots of every journey step.** CI attaches them to each PR's run as a `journey-screenshots` download, and the [CI report](docs/developing/ci-report.md) links the run.

### What the tests are for

The tests exist to do these things:

- keep `main` deployable, because merging deploys
- make refactoring safe
- protect the risky rules: tenancy, clock changes, who is notified, and row locks
- show what the user sees
- stay fast and deterministic, with CI under 5 minutes
- make the right place for a new test obvious

[Where a test goes](docs/developing/test-seams.md) lists what each kind of test covers.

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

The [project board](docs/developing/project-board.md) holds what's next. Other ideas, not yet ticketed: open (unassigned) Shifts and shift swaps.

## Author

**Simon Blurton**: [LinkedIn](https://www.linkedin.com/in/simon-blurton)

© Simon Blurton. All rights reserved. The code is public for portfolio purposes only. No licence is granted to use, copy, modify or distribute it.
