# Splitting a ticket

Split only where each part makes sense and can be tested by itself. The parts are vertical slices, each its own PR: each sub-issue delivers something a human can test in the browser, so a backend change ships with the UI that shows it. A sub-issue that only touches `packages/shared` or `apps/api` has nothing to test, so fold it into the slice that first uses it. Where no such split exists, keep the ticket whole and say why at the top of the PR.

1. Create the sub-issues with the parent's acceptance criteria shared out between them. Link each to the parent as a sub-issue, and chain them with blocked-by so they ship in order (commands in `docs/agents/issue-tracker.md`).
2. Under `/go`, also label each one `ready-for-agent`, add it to the board with the parent's Theme and Status Todo, and list the numbers in your report: `/go` only finds tickets that have both.
3. Ship only the first sub-issue. The others wait for their own run.

With the user there, they say yes before step 1 (`attended.md`).
