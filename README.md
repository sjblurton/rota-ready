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
  <em>I think watching it fill in is pretty cool. A scripted stand-in here, not Claude.</em>
</p>

**[Open the app](https://rotaready.dev)** (without Draft with AI) · **[API docs](https://rotaready.dev/api/docs)**

## What it does

- Build and publish the week on phone or computer.
- Staff see their shifts on a private link.
- Swapping is easier: they ask for cover, and you give the shift to someone else.
- See which weekends and bank holidays each person has worked.
- Claude can draft a week and explain skipped shifts.

## Hard problems

### AI that writes a rota without breaking the rules

At first the AI basically copied previous weeks, ignored fairness and gave some people more than their maximum hours.

Code now checks each shift for overlaps, days off, maximum hours, rest, closing times and roles, and skips any that break a rule. I'm still correcting fairness: the draft doesn't use the weekend counts yet.

### One contract for each API endpoint

My first attempt aimed for 100% test coverage, but mocking the back end covered up errors. In the worst one, any signed-in user could read any pub's data.

Now the API and browser tests run against a real back end. [Zod](https://zod.dev) schemas sit between the web app and the API (the server), so both talk the same language, and each endpoint's [contract](docs/adr/0020-endpoint-contracts-drive-mounting-parsing-and-docs.md) checks input and writes the API docs.

### Folders that had to be rethought

A quick plan and flat folders got out of hand as the app grew. I moved to feature folders in the front end and modules in the back end, with lint rules keeping each component's and endpoint's own files private.

## How I work with AI agents

Claude writes the code. I direct it, as reviewer and manager.

I usually run a retro once a day, looking back at what went wrong. What slipped through becomes a lint rule, a hook or a reviewer.

Planning is the main thing. Claude questions me until we know what done is. That becomes a spec and tickets, and AI reviewers check the code against the spec. Bigger screen changes get prototypes first. The planning leans on [Matt Pocock's skills](https://github.com/mattpocock/skills).

An overnight run once built about six tickets on a new kind of code. I wasn't happy with the syntax: it all had to be rewritten. Now a new kind of code is built alone until I approve it.

## Stack

TypeScript, React, Express, Prisma, Postgres, Zod, the Claude API, Vitest and Playwright.

## Why it matters to me

It's a fun problem that I think I can solve, to give people time back.

## Where to look next

- [Run it yourself](docs/developing/run-it-yourself.md)
- [Where the code lives](docs/developing/code-layout.md)
- [Where a test goes](docs/developing/test-seams.md)
- [How unfair a draft was](docs/draft-fairness/before/ordinary.md)
- [What's planned](docs/developing/project-board.md)

**Simon Blurton** · [LinkedIn](https://www.linkedin.com/in/simon-blurton)

This project takes no outside pull requests.

© Simon Blurton. [All rights reserved](LICENSE.md).
