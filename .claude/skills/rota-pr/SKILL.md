---
name: rota-pr
description: "Use when writing a PR body in Rota Ready, including where screenshots go."
license: MIT
metadata:
  source: mattpocock/skills@5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/pr
---

The Owner reads the body on their phone: what the PR is for, the pictures, what was tried and what is left to try. Everything else has to earn its place. Use this template:

```markdown
Closes #<n>

## What this does

<one or two sentences on what we are achieving>

## Pictures

| Before | After |
| --- | --- |
| <img> | <img> |

## What the browser reviewer tried

<a link to its report, then a few lines>

## Try it yourself

1. <Run `pnpm dev:seed`, sign in as `dev@seeded.com` / `seeded`>
2. <where to go and what to do, and what the Owner should see>

<details><summary>For review</summary>

<technical notes>

</details>

## Left undone or unchecked

<`None`, or one bullet each>
```

A PR that needs care puts a box above all of this (**Merge with care**, below). Write one `Closes #<n>` line for each ticket, or `Part of #<n>` when the ticket stays open. A choice the Owner must make goes above `## What this does`. Use the domain language from `GLOSSARY.md`, and skip preambles.

## Word limit

CI fails a body over 400 words. `.github/scripts/check-pr-description.mjs` counts it, leaving out pictures, link addresses, the attribution lines, and HTML comments and collapsed `<details>` blocks that start a line.

Technical notes, and anything another rule asks you to put in the body, such as why a `useMemo` is there or the deployed PR a `squawk-ignore` relies on, go in the one collapsed **For review** block, left out when empty. Test results, how a test was proved to fail and review findings you fixed go in your report, not the body.

The check reads the body as it is when the job runs, so after an edit re-run it: `gh run rerun <run id> --failed`.

## Sections

### Pictures

Only when a screen changes: before and after, side by side, with just an `After` column for a new screen. A design check (`docs/mockups/README.md`, **Design check**) puts mock-up beside build here.

Add a GIF when the PR adds or changes an action or a form error, or fixes a bug you can see move. A change that a still shows stays a still. To make one, start a recording with `startGif` (`apps/web/e2e/record-gif.ts`) on a phone-sized page, make each action in the journey with its `press` or `type`, call `stop` (in a `when`: `beforeAll` and `afterAll`), and run `pnpm pr:gif <folder> e2e/<file>.e2e.ts`. Name the part that changes, keep it to a few seconds, watch the frames before uploading, and write the size it printed under the GIF. A journey's data is made up; never record real data.

Upload with `pnpm pr:shot <pr> <png|gif|jpg|webp>...` and paste the image lines it prints: they are pinned to a commit on the permanent `pr-screenshots` branch, so they outlive the PR. Open the PR first, since the script needs its number. Screenshot only the app running on seeded dev data: the repo is public.

A PR that changes a screen the README shows retakes the README images with `pnpm screenshots` in the same PR.

### What the browser reviewer tried

Only on a PR the browser reviewer goes on, written after its review. Link the report comment, then say where it hesitated, what held up, what it couldn't check and the small things left for the follow-up PR. The `gh pr ready` hook refuses such a PR without it.

### Try it yourself

Numbered steps for what a GIF or picture can't show, in the browser or the terminal. Every PR has this section: when the pictures show it all, one line says so.

- Start with the setup: `pnpm dev:seed` (or `pnpm dev:seed <issue>`) and the sign-in, `dev@seeded.com` (or `<issue>@seeded.com`) / `seeded`, plus any `.env` line to add and the restart it needs.
- Each step names one place and one action, and ends with what the Owner should see. Write the screen and button names as the UI shows them.
- A step that should trigger a rule, warning or error states the seeded values that make it trigger, and the sum: "Kit Morgan's Maximum Hours is 15; six evenings of 17:00 to close is 33 h, so the third and later Shifts are skipped." Work the sum from the seed before writing the step.
- A change that only touches access gets a step as someone who should be turned away, and what they see.
- A change with nothing to see in the browser gets the commands to run and the output to expect. When nobody can test it by hand, write one line that says so, and why.

Every number in the body is one you read from a command's output, a test, or the seed.

### Mock-up

A PR that adds or changes an HTML file in `docs/mockups/` links it as a private artifact page: follow `docs/mockups/README.md`, **Links in PRs**.

### Left undone or unchecked

Anything a user would notice that the PR leaves undone or behaves oddly, every difference from the mock-up, and anything you couldn't check. Write `None`, or one bullet for each, starting with its verdict:

- `- #123: <what>`, where an open ticket covers it.
- `- Leave: <what, and why it stays>`. A review finding you don't fix is one of these. A gap that deserves a new ticket is one too, with that recommendation at the top of the body.

Up to the next `## `, the `gh pr ready` hook refuses every other line, tables and sub-headings included, and an empty section. Indent a line that carries on a bullet.

### Merge with care

A PR needs care when it has the `merge with care` label, or `pr-reviewers.mjs` names the blast radius review for it. Its description starts with this box, above `Closes #<n>` and outside `<details>`, where GitHub draws no alert. GitHub shows it in red. No other PR says anything about care.

```markdown
> [!CAUTION]
> **Merge with care: <why, in one plain sentence a non-expert understands>.**
>
> - **What could go wrong:** <what breaks, and who would notice>
> - **How to undo it:** <the steps, or that it can't be undone>
> - **Check after merging:** <where to look, and what you should see>
```

The `gh pr ready` hook refuses such a PR without all four parts, and waits for `blast-radius-review`. Run that review again after any change to app code.

[`.github/scripts/merge-with-care.mjs`](../../../.github/scripts/merge-with-care.mjs) says which files earn the label. When the change needs care and the script misses it, or a review says `Needs merge with care`, add the label yourself with `gh pr edit <n> --add-label 'merge with care'`, then run `node .claude/hooks/pr-reviewers.mjs <n>` again.

When a file the script names can't hurt anybody live on this PR, such as a reworded message in a workflow, write this under **Left undone or unchecked**, one line for each file, then take the label off with `gh pr edit <n> --remove-label 'merge with care'`:

```markdown
- Leave: no `merge with care` label for `<path>`, because <why it isn't real here>.
```

A moved package is named the same way, by each name the script prints. Any file or package without a line still brings the label, the box and the review. "Too many files" can't be waived. The lines count only on a PR the repo's owner opened, and never while the label is on.
