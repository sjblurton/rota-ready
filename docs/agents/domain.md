# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

This repo is single-context: one `GLOSSARY.md` and `docs/adr/`, both at the root.

## Before exploring, read these

- **`GLOSSARY.md`**.
- **`docs/adr/`**: read the ADRs that touch the area you're about to work in.

The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) adds to them when terms or decisions get resolved.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Name new ADRs without a number

A ticket or PRD that plans a decision says "a new ADR", not "ADR-0013": the number is the next free one when the ADR is written, and planned numbers collide.

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders), but worth reopening because…_
