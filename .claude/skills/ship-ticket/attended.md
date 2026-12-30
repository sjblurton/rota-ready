# Shipping with the user there

For a run the user started by typing `/ship-ticket`. Follow `SKILL.md`, with these differences.

When they are going away and want several tickets shipped, follow `.claude/skills/go/SKILL.md` instead: one fresh sub-agent each.

## Choosing a ticket

With a ticket number, use it. Otherwise list the open issues (commands in `docs/agents/issue-tracker.md`) and keep the **startable** ones: labelled `ready-for-agent`, unassigned, and with zero open blockers. Count blockers with the REST call in the tracker doc's **Count open blockers** line: one call per ticket also returns its sub-issues.

A ticket with open sub-issues (`sub_issues_summary` in the same call) is a parent: skip it and consider its sub-issues instead.

Rank by **critical path**: the ticket whose completion unblocks the most other open tickets, counted transitively, comes first. Break ties by the lower issue number.

Done when you can name the ticket, and say what it unblocks and why it beat the runner-up.

## Asking

In place of *When to stop*: ask them about a genuine product decision, a destructive action, work outside the ticket, or a change that only works with a production setting changed (such as those in `docs/production.md`, **Production auth and email settings**) or a paid service added. Ask for nothing else.

- **A ticket too big for one PR:** show them the proposed sub-issues from `split.md`, with the browser check each one adds, and create them on a yes.
- **A missing mock-up:** agree it with them before building (`docs/mockups/README.md`).

## After the draft PR opens

1. **Wait for CI** with `pnpm ci:wait <n>`, here and after every later push. When CI fails, fix the cause and push again.
2. **Review:** run `node .claude/hooks/pr-reviewers.mjs <n>`, then run every skill it names with the PR number, all at once and whatever the diff size. Fix every documented-standard breach and every spec gap. Fix the smells that are cheap and clear. Leave the rest, with a one-line reason each. When a review says `Needs merge with care`, run `gh pr edit <n> --add-label 'merge with care'` and the script again. Re-run the checks from step 3, push and wait for CI.
3. **Record it:** each finding you leave goes in the body under *Left undone or unchecked*, as `Leave:` with its reason. The report lists the fixed ones.
4. **Mark it ready** with `gh pr ready <n>`. A hook refuses until each skill the script names has finished on that PR in this session. It also refuses when app code changed after the last `code-review` began, a test after the last `tests-review`, or a page after the last `docs-review`, so run that one again after such a fix. The same holds for app code after the last `blast-radius-review`, which also wants three lines in the body (`rota-pr`, **Merge Danger**).

Then clean up as step 5 says. The report gives the PR link, what was built, what the review found (fixed and left), and anything not run and why.

Done when CI passes, every finding is fixed or listed with its reason, the PR is out of draft and the worktree is gone.
