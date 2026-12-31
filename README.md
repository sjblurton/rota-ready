<p align="center">
  <img src="apps/web/public/favicon.svg" alt="The Rota Ready logo: a deep teal rounded square with three staggered white bars" width="72">
</p>

# Rota Ready

[![CI](https://github.com/sjblurton/rota-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/sjblurton/rota-ready/actions/workflows/ci.yml)
[![Live app](https://img.shields.io/badge/live_app-rotaready.dev-brightgreen)](https://rotaready.dev)

**Staff rotas for UK pubs and restaurants, with AI that drafts the week one shift at a time.**

I used to be a head chef. The rota was a pain: keeping it fair and covered, with people ringing in sick.

<p align="center">
  <img src="docs/images/draft-with-ai.gif" alt="A rota on a phone: the Owner asks for a draft, Shifts appear on the empty week one by one, then the panel says which two were skipped and what is still short" width="320">
  <br>
  <em>I think watching it fill in is pretty cool. A scripted stand-in, not Claude.</em>
</p>

**[Open the app](https://rotaready.dev)** (without Draft with AI) · **[API docs](https://rotaready.dev/api/docs)**

## Why a rota app

On a team, somebody usually knows the domain, the work itself, and writes the user stories. Alone, I needed a problem I understood: I've written rotas and worked to other people's. With AI, planning seems the most important stage.

It's a fun, not-too-easy problem I think I can solve, to give people time back.

## What it does

- Build and publish the week on phone or computer.
- Staff see their shifts on a private link.
- Swapping is easier: staff ask for cover, you reassign the shift.
- See who's worked which weekends and bank holidays.
- Claude can draft a week, and the app says why it skipped a shift.

## Hard problems

### AI rotas without broken rules

At first the AI basically copied previous weeks, ignored fairness and gave some people over their maximum hours.

Code now checks each shift for overlaps, days off, maximum hours, rest, closing times and roles, and skips any that fail. Fairness I'm still correcting: drafts don't use weekend counts yet.

### One contract per API endpoint

My first attempt aimed for 100% test coverage, but mocking the back end covered up errors. In the worst one, any signed-in user could read any pub's data.

Now API and browser tests use a real back end. [Zod](https://zod.dev) schemas sit between the web app and the API (the server), so both speak one language, and each endpoint's [contract](docs/adr/0020-endpoint-contracts-drive-mounting-parsing-and-docs.md) checks input and writes its docs.

### Folders, rethought

A quick plan and flat folders got out of hand as the app grew. I moved to front-end feature folders and back-end modules, with lint rules keeping each component's and endpoint's own files private.

## How I work with AI agents

Claude writes the code. I direct it, as reviewer and manager.

In a retro, usually daily, I review what went wrong. What slipped through becomes a lint rule, a hook or a reviewer.

Claude questions me until we know what done is. That becomes a spec and tickets for AI reviewers to check the code against. Bigger screen changes get prototypes first. Planning leans on [Matt Pocock's skills](https://github.com/mattpocock/skills).

One overnight run built about six tickets on a new kind of code. I wasn't happy with the syntax: it all had to be rewritten. My rule now: a new kind of code is built alone until I approve it.

## Stack

TypeScript, React, Express, Prisma, Postgres, Zod, Claude API, Vitest and Playwright.

## Where to look next

- [Run it yourself](docs/developing/run-it-yourself.md)
- [Where the code lives](docs/developing/code-layout.md)
- [Where a test goes](docs/developing/test-seams.md)
- [How unfair a draft was](docs/draft-fairness/before/ordinary.md)
- [What's planned](docs/developing/project-board.md)

**Simon Blurton** · [LinkedIn](https://www.linkedin.com/in/simon-blurton)

No outside pull requests.

© Simon Blurton. [All rights reserved](LICENSE.md).
