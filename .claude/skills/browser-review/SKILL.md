---
name: browser-review
description: Have a reviewer who can only use the app, never read its code, look at a PR's changed screens and committed pictures, then try to break it. Use when asked to browser-review a PR.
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
  "look": "full test"
}
```

- **title**: what the screens have in common. It opens the report.
- **screens**: each screen the PR changes, named in a few words as somebody using the app would name it, with what they came there to do. `wants` puts them in the situation the PR is about, in their own terms and without saying what changed, such as "send updates while somebody else is changing the same Week". Say how to reach it only as far as a person would already know.
- **pictures**: each committed picture the PR changes, with the step it belongs to.
- **seed**: the ticket seed's number, only when the builder added one and the state needs it. The builder deletes it before the PR is ready: bring it back as [Add a Venue for one ticket](../../../docs/developing/reseed-the-venue.md#add-a-venue-for-one-ticket) says, and delete it again after the review.
- **look**: `full test` or `quick look`, whichever `node .claude/hooks/pr-reviewers.mjs <pr>` says the PR needs.

In a full test the reviewer first tries each screen. The program unlocks the tools for breaking things only once every screen is reported, and then a screen's report can't change. The tools are awkward input, a second tab, and requests that fail or hang. A `wants` that needs somebody else changing something gets its second tab only then, and a quick look never gets one. It tries six things on each screen, old data, failure, focus and neighbours among them, so name only the screens the PR changes, except for a package update.

For a package update, the screens are the ones that depend on the package: find them with `git grep "from '<package>"` and give those in the brief, with `wants` saying what a person does there.

The reviewer reaches a state through the app, or through the seed. When a screen needs a state that is slow to set up and the builder added a ticket seed, use it.

In `title`, `screens` and `pictures`, leave out what changed, the ticket's wording and where the controls are: those are what the reviewer is there to find out.

## 3. Run it

```bash
pnpm browser-review <folder>/brief.json <folder>/out
```

Run it in the background: it waits for another browser review but runs beside heavy tests, takes up to 45 minutes for the reviewer, after its wait and setup, and stops everything it started. It needs local Supabase: start it as the `pnpm db:start` line in `.claude/skills/ship-ticket/SKILL.md` says. A failed run is a failed review: post the error on the PR with `gh pr comment`, then run it again.

## 4. Post the report

Look at every picture and GIF in `<folder>/out`. The report numbers its problems in one run. Check each one in the app and among the open tickets (`gh issue list --search "<words>"`), then write `<folder>/out/tickets.md`: one line for each number, starting with its mark. The reviewer can't see code or tickets, so these lines are yours.

```md
1. **Known:** #567 covers it.
2. **New:** Small. I recommend a line on the list Small fixes: Settings.
3. **Decided against:** #612, where it was kept because it is harder to press by accident.
4. **This PR's:** small, for the follow-up PR, with problem 2.
```

- **New:** no open ticket or list line covers it and nothing has decided it. Say where it goes (**Tickets from the report**): its own ticket, or which list. A problem the reviewer got wrong is also New: say why it is wrong.
- **This PR's:** a fault the PR brought in.
- **Known:** an open ticket or list line covers it. Name the ticket or list. When the problem shows something it doesn't say, comment that on it, with its picture (`pnpm pr:shot <ticket> <file>`).
- **Decided against:** somebody chose to leave it. Say where: the issue, PR, ADR or page.

The comment shows the New and This PR's problems, numbered again from 1, and counts the others; `report.md` keeps all of them. Point at another shown problem as `problem <number>`, with its number in the report.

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

Merging a PR is a yes to each ticket and list line its report recommends, unless the Owner says otherwise. After the merge, make them, then edit the report comment to put the ticket's or list's number on its line.

- **Its own ticket, in Backlog:** a serious problem (`go`, **Reviews and findings**), or a small one that needs a choice about how the product works. It carries the reviewer's **Try it yourself** steps, its GIF or picture and a link to the report comment. A bug's ticket also asks for a test that fails before the fix and passes after it, merged with the fix.
- **A line on a screen's list:** every other small problem.

## Small-fix lists

A list is one open ticket holding a screen's small problems, so that they are built together. A screen is a page, or a large box on it such as Add a Shift.

- **Find it:** `gh issue list --state open --search '"Small fixes" in:title'` shows every list. When none is for the screen, make one: `Small fixes: <the screen, as the app names it>`, labelled `future: product`, on the board as Backlog, Theme Product. Its body starts by pointing to this section.
- **Add a line** to its body: `- [ ] <the problem>`, with the steps, picture and report link indented under it. Say when it is a bug: its fix has a test that failed before it.
- **One ticket, not a parent:** a tick list with no sub-issues, and it needn't be one PR. A builder takes the lines that sit close together and leaves the rest unticked.
- **Build it** once it has five unticked lines: whoever adds the fifth takes off `future: product`, adds `ready-for-agent` and moves it to Todo. Before then, a ticket that is changing that screen anyway takes the lines that fit.
- **A PR that fixes lines**, a follow-up too, says `Part of #<list>` and names them. Never `Closes`: a line added while the PR waits would go with the list. Once it merges, tick each: `- [x] … (#<PR>)`. When every line is ticked, close the list and move it to Done. One left open with five or more unticked goes back to Todo, keeping `ready-for-agent`. One left open with fewer than five unticked goes back to Backlog, with `future: product` in place of `ready-for-agent`.
