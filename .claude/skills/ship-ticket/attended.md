# Shipping with the user there

For a run the user started by typing `/ship-ticket`. Follow `SKILL.md`, with these differences.

When they are going away and want several tickets shipped, follow `.claude/skills/go/SKILL.md` instead: one fresh sub-agent each.

## Choosing a ticket

With a ticket number, use it. Otherwise list the open issues (commands in `docs/agents/issue-tracker.md`) and keep the **startable** ones: labelled `ready-for-agent`, unassigned, and with zero open blockers. Count blockers with the REST call in the tracker doc's **Count open blockers** line: one call per ticket also returns its sub-issues.

A ticket with open sub-issues (`sub_issues_summary` in the same call) is a parent: skip it and consider its sub-issues instead.

Rank by **critical path**: the ticket whose completion unblocks the most other open tickets, counted transitively, comes first. Break ties by the lower issue number.

Done when you can name the ticket, and say what it unblocks and why it beat the runner-up.

## Asking

In place of *When to stop*: ask them about a genuine product decision, a destructive action, work outside the ticket, or a change that only works with a production setting changed (such as those in `docs/developing/production-settings.md`, **Production auth and email settings**) or a paid service added. Ask for nothing else.

- **A ticket too big for one PR:** show them the proposed sub-issues from `split.md`, with the browser check each one adds, and create them on a yes.
- **A missing mock-up:** agree it with them before building (`docs/mockups/README.md`).

## After the draft PR opens

1. **Wait for CI** with `pnpm ci:wait <n>`, here and after every later push. When CI fails, fix the cause and push again.
2. **Review**, and deal with the findings as `.claude/skills/go/SKILL.md`, **Reviews and findings**, says, fixing them yourself. Re-run the checks from step 3, push and wait for CI.
3. **Mark it ready** with `gh pr ready <n>`. A hook refuses until each reviewer the script names has finished on that PR in this session.

Then clean up as step 5 says. The report gives the PR link, what was built, what the review found (fixed and left), and anything not run and why.

Done when CI passes, every finding is fixed or listed with its reason, the PR is out of draft and the worktree is gone.
