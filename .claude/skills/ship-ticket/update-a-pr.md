# Updating an open PR

When the user reports something missing or broken in the browser and the comment doesn't say where, ask which screen and which steps before anyone starts on it.

1. **Set up** on the PR's branch. It is detached, so it works even when the user has the branch checked out:

   ```bash
   pnpm wt <scratchpad>/<issue>-wt <branch>
   ```

2. **Merge** in a separate command, because the checkout hook reads a command before it runs, when the worktree doesn't exist yet:

   ```bash
   git -C <scratchpad>/<issue>-wt merge --no-edit origin/main
   ```

3. **Fix** the conflicts and address each finding or review comment. Run the checks from `SKILL.md` step 3, and read `screens.md` when a fix changes what a user sees. A bug the browser reviewer found gets a test that failed before its fix, because that reviewer runs once (`browser-review`). For an acceptance criterion it found missing, the test follows the reviewer's own steps.
4. **Push** with `git push origin HEAD:refs/heads/<branch>`, following the rule in `SKILL.md` step 4 on picking up `origin/<branch>` and `origin/main`. When an HTML mock-up changed, republish it (`docs/mockups/README.md`, **Links in PRs**).
5. **Answer:** reply to each review comment with what changed. A review finding you leave goes in the body under *Left undone or unchecked*, as `Leave:` with its reason.
6. **CI:** with the user there, wait with `pnpm ci:wait <n>`. Under `/go`, don't: the coordinator watches it.
7. **Clean up** with `pnpm wt:done <path>`. Tell the user their local copy of the branch is behind if they have it checked out.

Done when every finding and comment has an answer, the worktree is gone, the user knows whether their local branch is behind and, with them there, CI passes on the pushed commit.
