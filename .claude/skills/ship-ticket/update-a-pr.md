# Updating an open PR

When the user reports something missing or broken in the browser and the comment doesn't say where, ask which screen and which steps before anyone starts on it.

1. **Set up** on the PR's branch:

   ```bash
   pnpm wt <scratchpad>/<issue>-wt <branch>
   ```

2. **Merge** with `git -C <scratchpad>/<issue>-wt merge --no-edit origin/main`.
3. **Fix** the conflicts and address each finding or review comment. Read the ticket as `SKILL.md` step 2 says, and run the checks from step 3. Report each acceptance criterion a fix touches as step 5 says. Read `screens.md` when a fix changes what a user sees. A bug the browser reviewer found gets a test that failed before its fix.
4. **Push** with `git push origin HEAD:refs/heads/<branch>`, following the rule in `SKILL.md` step 4 on picking up `origin/<branch>` and `origin/main`. When an HTML mock-up changed, republish it (`docs/mockups/README.md`, **Links in PRs**).
5. **Answer:** reply to each review comment with what changed. With the user there, review again as `.claude/skills/go/SKILL.md`, **Reviews and findings**, says; under `/go` the coordinator does. A review finding you leave goes in the body under *Left undone or unchecked*, as `Leave:` with its reason.
6. **CI:** with the user there, wait with `pnpm ci:wait <n>`. Under `/go`, don't: the coordinator watches it.
7. **Clean up** with `pnpm wt:done <path>`. Tell the user their local copy of the branch is behind if they have it checked out.

Done when every finding and comment has an answer and, with the user there, CI passes on the pushed commit.
