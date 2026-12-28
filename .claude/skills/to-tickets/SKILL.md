---
name: to-tickets
description: Break a plan, spec, grilling or conversation into tracer-bullet tickets with their blocking edges, published as GitHub issues. Use when the user asks for tickets or issues from a plan, or a grilling ends in agreed work.
license: MIT
metadata:
  source: mattpocock/skills@8497ce434abe59d36dc159ef47d46b4f84912c4f/skills/engineering/to-tickets
---

# To Tickets

Break a plan, spec, or conversation into a set of **tickets**: tracer-bullet vertical slices, each declaring the tickets that **block** it.

Tickets go to GitHub Issues: the commands are in `docs/agents/issue-tracker.md` and the labels in `docs/agents/triage-labels.md`.

## Process

### 1. Gather context

Work from whatever is already in the conversation context. If the user passes a reference (a spec path, an issue number or URL) as an argument, fetch it and read its full body and comments.

### 2. Explore the codebase (optional)

If you have not already explored the codebase, do so to understand the current state of the code. Ticket titles and descriptions should use the vocabulary of `GLOSSARY.md`, and respect the ADRs in `docs/adr/` for the area you're touching.

Look for opportunities to prefactor the code to make the implementation easier. "Make the change easy, then make the easy change."

### 3. Draft vertical slices

Break the work into **tracer bullet** tickets.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, tests): vertical, NOT a horizontal slice of one layer
- A completed slice is demoable or verifiable on its own
- Each slice is sized to fit in a single fresh context window
- Any prefactoring should be done first

</vertical-slice-rules>

**A UI parent links its mock-up** (`docs/mockups/`, see its README) and ends with a design review child. That child compares the built screens side by side with the mock-up and blocks on every other child.

**With a mock-up, each ticket claims its screens.** List every screen the mock-up can show (pages, tabs, sheets, dialogs), then give each ticket the ones it builds.

Give each ticket its **blocking edges**: the other tickets that must complete before it can start. A ticket with no blockers can start immediately.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand–contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own ticket blocked by the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in a ticket blocked by every migrate batch. When even the batches can't stay green alone, keep the sequence but let them share an integration branch that all block a final integrate-and-verify ticket; green is promised only there.

### 4. Quiz the user

Present the proposed breakdown as a numbered list. For each ticket, show:

- **Title**: short descriptive name
- **Blocked by**: which other tickets (if any) must complete first
- **What it delivers**: the end-to-end behaviour this ticket makes work
- **Mock-up screens**, when there is a mock-up: the ones it builds

Under the list, name every mock-up screen that no ticket claims.

Ask the user:

- Does the granularity feel right? (too coarse / too fine)
- Are the blocking edges correct: does each ticket only depend on tickets that genuinely gate it?
- Should any tickets be merged or split further?

Iterate until the user approves the breakdown.

### 5. Publish the tickets

Publish the approved tickets as GitHub issues, one per ticket, in dependency order (blockers first) so each ticket's blocking edges can reference real issue numbers. Set the edges as native blocked-by dependencies. If the source was an existing issue, make each ticket its sub-issue. Add each ticket to the project board with its Status and Theme. Apply the `ready-for-agent` triage label unless instructed otherwise; the tickets are agent-grabbable by construction. The commands for each step are in `docs/agents/issue-tracker.md`.

Also label `design-check` each ticket that builds mock-up screens or changes the look a lot.

With a mock-up, screenshot each claimed screen. Once a ticket has its number, upload its screenshots with `pnpm pr:shot <ticket> <png>...` and add the image lines to its body.

Work the **frontier**: any ticket whose blockers are all done. For a purely linear chain that means top to bottom.

Do NOT close or modify any parent issue.

<issue-template>

## Parent (optional)

The parent issue's title followed by its reference on the tracker.

## What to build

The end-to-end behaviour this ticket makes work, from the user's perspective, not layer-by-layer implementation.

## Mock-up screens (only with a mock-up)

Each screen's name, then its screenshot.

## Acceptance criteria

- [ ] Criterion 1
- [ ] Criterion 2

## Tests

Which behaviour gets a journey step and which gets an API, unit or hook test, chosen by `.claude/skills/scenario-tests/SKILL.md` (*Rota Ready specifics*) and `react.md` beside it (*Whether to add one*).

## Blocked by

- A reference to each blocking ticket, or "None (can start immediately)". Omit this section when blockers were set as native dependencies.

</issue-template>

Avoid specific file paths or code snippets: they go stale fast. Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.
