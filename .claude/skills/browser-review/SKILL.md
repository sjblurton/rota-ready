---
name: browser-review
description: Have a reviewer who can only use the app, never read its code, look at a PR's changed screens and committed pictures. Use when asked to browser-review a PR.
argument-hint: <PR number>
---

# Browser review of a PR

You start the reviewer and post what it says. It is a separate Claude that sits in an empty folder with tools for one hidden browser, so what it knows of the change is what you put in its brief.

## 1. Check out the PR

In a worktree at the PR's head, or at its merge commit once merged (`pnpm wt <dir>`, then `git -C <dir> checkout --detach <commit>`). A worktree from before this skill has no reviewer: run it from `main` and say in the comment which version it saw.

## 2. Write the brief

`<folder>/brief.json`, outside the repo:

```json
{
  "screens": [{ "screen": "A person's own page, opened from the Staff list", "wants": "remove somebody who has left" }],
  "pictures": [{ "file": "<absolute path to a .png>", "step": "Click **Publish**, once the Week looks right." }],
  "seed": "123"
}
```

- **screens**: each screen the PR changes, named as somebody using the app would name it, with what they came there to do. Say how to reach it only as far as a person would already know.
- **pictures**: each committed picture the PR changes, with the step it belongs to.
- **seed**: the ticket seed's number, only when the state needs one.

The script refuses file names and code. Also leave out what changed, the ticket's wording and where the controls are: those are what the reviewer is there to find out.

## 3. Run it

```bash
pnpm browser-review <folder>/brief.json <folder>/out
```

The `out` folder must be new or empty. Run it in the background: it waits for other heavy tests, takes several minutes and stops everything it started. It needs `pnpm db:start` (from the main checkout). A failed run is a failed review: report it, with the error.

## 4. Post the report

Look at every picture in `<folder>/out` yourself. Then upload them (`pnpm pr:shot <pr> <folder>/out/*.png`), swap each file name in `report.md` for the address it printed, and post it as one comment starting with a line holding only `> *Written by Claude Code.*`, then a blank line.

Keep the reviewer's words. Add your own judgement below them, marked as yours, when a note is wrong or already known.

Done when the comment is on the PR, with every screen and picture in the brief listed, `Not checked` ones included.
