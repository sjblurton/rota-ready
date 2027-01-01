<p align="center">
  <img src="apps/web/public/favicon.svg" alt="The Rota Ready logo: a deep teal rounded square with three staggered white bars" width="72">
</p>

# Rota Ready

[![CI](https://github.com/sjblurton/rota-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/sjblurton/rota-ready/actions/workflows/ci.yml)
[![Live app](https://img.shields.io/badge/live_app-rotaready.dev-brightgreen)](https://rotaready.dev)
[![API docs](https://img.shields.io/badge/API_docs-Scalar-orange)](https://rotaready.dev/api/docs)

**Staff rotas for UK pubs and restaurants, with AI that drafts the week one shift at a time.**

I used to be a head chef. The rota was a pain: keeping it fair and covered, with people ringing in sick.

<p align="center">
  <img src="docs/images/draft-with-ai.gif" alt="A rota on a phone: the Owner asks for a draft, Shifts appear on the empty week one by one, then the panel says which two were skipped and what is still short" width="320">
  <br>
  <em>I think watching it fill in is pretty cool. A scripted stand-in here, not Claude.</em>
</p>

**[Open the app](https://rotaready.dev)** (without Draft with AI) · **[API docs](https://rotaready.dev/api/docs)**

## Why a rota app

On a team, somebody usually knows the domain and writes the user stories. On my own, I needed a problem I understood. I know rotas from both sides: writing them and working to them. With AI, planning seems the most important stage.

The problem's fun too, and solving it gives people time back.

## What it does

- Build and publish rotas on phone or computer.
- Staff see their shifts on a private link.
- Swapping is easier: they ask for cover, and you give someone else the shift.
- See who has worked which weekends and bank holidays.
- Claude can draft a week, with reasons for skipped shifts.

## Hard problems

### AI that writes a rota without breaking the rules

At first the AI copied previous weeks, ignored fairness and gave some people more than their maximum hours.

Code now checks each shift for overlaps, days off, maximum hours, rest, closing times and roles, and skips any that break a rule. I'm still correcting fairness.

### One contract per API endpoint

My first attempt aimed for 100% coverage, but mocking the back end covered up errors. In the worst, any signed-in user could read any pub's data.

Now API and browser tests use a real back end. [Zod](https://zod.dev) schemas sit between the web app and the API, so both talk the same language, and each endpoint's [contract](docs/adr/0020-endpoint-contracts-drive-mounting-parsing-and-docs.md) checks input and writes the API docs.

### Folders, rethought

As the app grew, flat folders got out of hand. Now the front end has feature folders and the back end modules, and lint keeps each component's and endpoint's files private.

## How I work with AI agents

Claude writes the code. I direct it, as reviewer and manager.

I work in one-day sprints and spend heaps of time planning. Claude questions me until we know what done is, using [Matt Pocock's skills](https://github.com/mattpocock/skills). That becomes a spec and tickets.

My [/go skill](.claude/skills/go/SKILL.md) runs agents while I sleep or eat. AI reviewers check code against the spec before I do.

I usually run a daily retro. What slipped through becomes a lint rule, a hook or a reviewer.

## Stack

TypeScript, React, Express, Prisma, Postgres, Zod, the Claude API, Vitest and Playwright.

## Where to look next

The how-it's-built and developer pages are also [a site](https://sjblurton.github.io/rota-ready/) you can search.

- [How the AI drafts a Rota](docs/how-its-built/how-the-ai-drafts-a-rota.md)
- [How the API is built](docs/how-its-built/how-the-api-is-built.md)
- [How I work with AI agents](docs/how-its-built/how-i-work-with-ai-agents.md)
- [Run it yourself](docs/developing/run-it-yourself.md)
- [Where the code lives](docs/developing/code-layout.md)
- [How the UI is built](docs/how-its-built/how-the-ui-is-built.md)
- [Where a test goes](docs/developing/test-seams.md)
- [How unfair a draft was](docs/draft-fairness/before/ordinary.md)
- [What's planned](docs/developing/project-board.md)

**Simon Blurton** · [LinkedIn](https://www.linkedin.com/in/simon-blurton)

No outside pull requests.

© Simon Blurton. [All rights reserved](LICENSE.md).
