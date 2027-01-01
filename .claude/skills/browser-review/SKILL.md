---
name: browser-review
description: Have a reviewer who can only use the app, never read its code, look at a PR's changed screens and committed pictures, check the ticket after a blind try, then try to break it. Use when asked to browser-review a PR.
argument-hint: <PR number>
---

# Browser review of a PR

You start the reviewer and post what it says. It is a separate Claude that sits in a new temporary folder, away from the repo, with tools for one hidden browser, so what it knows of the change is what you put in its brief.

A PR gets one run, once the other reviewers' first findings are fixed and every acceptance criterion is met (`go`, **Reviews and findings**). Later commits don't ask for another: only a rewrite that drops the commit it saw does.

## 1. Check out the PR

In a worktree of its own (its seed restarts the API of a journey running in the same folder), at the PR's head, or at its merge commit once merged (`pnpm wt <dir>`, then `git -C <dir> checkout --detach <commit>`). An open PR whose branch has no `apps/web/e2e/browser-review/finished-run.ts` needs `main` merged into it first, or the run won't count. A merged one that old is run from `main`: say in the comment which version it saw.

## 2. Write the brief

`<folder>/brief.json`, outside the repo:

```json
{
  "title": "Staff pages",
  "screens": [{ "screen": "One person's page", "wants": "from the Staff list, remove somebody who has left" }],
  "pictures": [{ "file": "<absolute path to the picture>", "step": "Click **Publish**, once the Week looks right." }],
  "seed": "123",
  "criteria": ["An Owner can archive somebody from their own page."]
}
```

- **title**: what the screens have in common. It opens the report.
- **screens**: each screen the PR changes, named in a few words as somebody using the app would name it, with what they came there to do. Say how to reach it only as far as a person would already know.
- **pictures**: each committed picture the PR changes, with the step it belongs to.
- **seed**: the ticket seed's number, only when the builder added one and the state needs it. The builder deletes it before the PR is ready: bring it back as [Add a Venue for one ticket](../../../docs/developing/reseed-the-venue.md#add-a-venue-for-one-ticket) says, and delete it again after the review.
- **criteria**: for a full test, the ticket's acceptance criteria that somebody using the app can check. Put each in plain words without changing what it asks. Leave it out for a quick look. `node .claude/hooks/pr-reviewers.mjs <pr>` says which the PR needs.

With `criteria`, the reviewer first tries each screen blind. The program shows it the criteria only once every screen is reported, and then a screen's report can't change. When every point is reported too, the program unlocks the tools for breaking things: awkward input, a second tab, and requests that fail or hang. It tries six things on each screen, old data, failure, focus and neighbours among them, so name only the screens the PR changes, except for a package update.

For a package update, the screens are the ones that depend on the package: find them with `git grep "from '<package>"` and give those in the brief, with criteria saying what a person does there.

The reviewer reaches a state through the app, or through the seed. When a screen needs a state that is slow to set up and the builder added a ticket seed, use it.

The script refuses file names and code. In `title`, `screens` and `pictures`, leave out what changed, the ticket's wording and where the controls are: those are what the reviewer is there to find out.

## 3. Run it

```bash
pnpm browser-review <folder>/brief.json <folder>/out
```

The `out` folder must be new or empty. Run it in the background: it waits for another browser review but runs beside heavy tests, takes up to 45 minutes for the reviewer, after its wait and setup, and stops everything it started. It needs local Supabase: start it as the `pnpm db:start` line in `.claude/skills/ship-ticket/SKILL.md` says. A failed run is a failed review: post the error on the PR with `gh pr comment`, then run it again.

## 4. Post the report

Look at every picture and GIF in `<folder>/out`. The report numbers its problems in one run. Check each one in the app and among the open tickets (`gh issue list --search "<words>"`), then write `<folder>/out/tickets.md`: one line for each number, starting with its mark. The reviewer can't see code or tickets, so these lines are yours.

```md
1. **Known:** #567 covers it.
2. **New:** I recommend a small ticket.
3. **Decided against:** #612, where it was kept because it is harder to press by accident.
4. **This PR's:** small, for the follow-up PR, with problem 2.
```

- **New:** no open ticket covers it and nothing has decided it. A problem the reviewer got wrong is also New: say why it is wrong.
- **This PR's:** a fault the PR brought in. A point of the ticket that is missing is this or New.
- **Known:** an open ticket covers it. Name the ticket. When the problem shows something the ticket doesn't say, comment that on the ticket, with its picture (`pnpm pr:shot <ticket> <file>`).
- **Decided against:** somebody chose to leave it. Say where: the issue, PR, ADR or page.

The comment shows the New and This PR's problems, numbered again from 1, and counts the others; `report.md` keeps all of them. Point at another shown problem as `problem <number>`, with its number in the report, one number each time: `problem 2 and problem 3`.

A report with no problems needs no `tickets.md`. Then upload the pictures and build the comment, which puts each shown line under its problem:

```bash
pnpm browser-review:comment <pr> <folder>/out
```

`<folder>/out/comment.md` is the comment. Keep the reviewer's words and layout. Post it with this command, in the foreground: the `gh pr ready` hook looks for the line it prints, which names the commit the reviewer saw.

```bash
gh pr comment <pr> --body-file <folder>/out/comment.md && cat <folder>/out/finished.txt
```

Only a completed run has a `finished.txt`. Never type its line yourself.

Then, on a PR that isn't merged, write **What the browser reviewer tried** into its body (`rota-pr`).

Done when the comment is on the PR, with every screen and picture in the brief listed, not checked ones included, and an unmerged PR's body says what was tried.

## Tickets from the report

Merging a PR is a yes to each new ticket its report recommends, unless the Owner says otherwise. Make them in Backlog. Each carries the reviewer's **Try it yourself** steps, its GIF or picture and a link to the report comment. A bug's ticket also asks for a test that fails before the fix and passes after it, merged with the fix. Then edit the report comment to put each ticket's number on its line.
