---
name: ship-ticket
description: Pick the highest-value unblocked ticket (or the one named) and ship it end to end - build, review, fix, commit, push, PR. Also covers updating an open PR and shipping tickets unattended, one sub-agent each.
disable-model-invocation: true
---

# Ship a ticket

Run the whole loop without pausing between steps. Stop to ask only for a genuine product decision, a ticket split (step 2), a destructive action, work outside the ticket, or a change that only works with a production setting changed (such as those in `docs/production.md`, **Production auth and email settings**) or a paid service added. Report once, at the end.

Run every block of shell commands under `set -euo pipefail`, so a failed `cd` or `pnpm wt` stops the commands after it instead of running them in the main checkout.

## 1. Pick the ticket

If a ticket number was given, use it. Otherwise list open issues (commands in `docs/agents/issue-tracker.md`) and keep the **startable** ones: labelled `ready-for-agent`, unassigned, and with zero open blockers. Count blockers with the REST call in the tracker doc's **Count open blockers** line: one call per ticket also returns its sub-issues.

A ticket with open sub-issues (`sub_issues_summary` in the same REST call) is a parent: skip it and consider its sub-issues instead.

Rank by **critical path**: the ticket whose completion unblocks the most other open tickets, counted transitively, comes first. Break ties by the lower issue number.

Done when you can name the ticket, and say what it unblocks and why it beat the runner-up.

## 2. Size it

One ticket ships as one PR the user can review in a sitting and check in the browser. When a ticket is too big for that, propose splitting it into sub-issues, each its own PR. Split into vertical slices: each sub-issue delivers something a human can test in the browser, so a backend change ships with the UI that shows it. A sub-issue that only touches `packages/shared` or `apps/api` has nothing to test, so fold it into the slice that first uses it.

To split:

1. Ask the user, showing the proposed sub-issues and the browser check each one adds.
2. On a yes, create them with the parent's acceptance criteria shared out between them. Link each one to the parent as a sub-issue, and chain them with blocked-by so they ship in order (commands in `docs/agents/issue-tracker.md`).
3. Ship only the first sub-issue through the rest of this loop. The others wait for their own run.

Done when the ticket fits one PR, or the user has chosen a split and you're shipping its first sub-issue.

## 3. Set up a worktree

The user may be working in the main checkout, so leave its branch and files as they are: every edit, merge and checkout happens in a worktree.

```bash
pnpm wt <scratchpad>/<issue>/wt
cd <scratchpad>/<issue>/wt
```

`pnpm wt` fetches, adds a worktree detached on `origin/main` (local `main` is often stale), copies the git-ignored `.env` that tests and dev need, and installs. Detached, the worktree never holds a branch, so the user can always check out the PR branch; you name the branch when you push (step 5). Every temporary file you make, the worktree included, goes in your own `<issue>/` folder in the session's scratchpad: other agents share the scratchpad, so write and delete only inside that folder.

Tests and the journey need local Supabase (`pnpm db:start`), which needs Docker Desktop. Start it from the main checkout, never from a worktree: Studio mounts a folder from where it starts, and Docker Desktop can't mount one under `/tmp`. When `supabase start` can't reach Docker, run `systemctl --user start docker-desktop` and prefix the command with `DOCKER_HOST=unix://$HOME/.docker/desktop/docker.sock`.

Done when `pnpm typecheck` passes in the worktree.

## 4. Build it

Read the ticket, its parent spec (#1), and every ADR and glossary term it touches. A UI ticket builds towards the mock-up it or its parent links. When `docs/mockups/README.md`, **Design check**, covers the ticket, start it before writing code. Before writing code, also settle where the tests go: follow the ticket's **Tests** section, or when it has none, choose by *Rota Ready specifics* in the scenario-tests skill and say which you chose in the PR body. Follow `AGENTS.md` and `.claude/skills/scenario-tests/SKILL.md`. Write each test so it fails without the change. For any test that could pass by accident, prove it: break the code, watch the test go red, then restore the code. `pnpm prove-red <file> <old> <new> -- <test command>`, with paths from the repo root, does all three and restores the file even on Ctrl-C or a crash.

- **Test databases:** each API test run creates and drops its own databases, so two checkouts never share test data.
- **New tests here, the rest in CI:** on this machine, run only the test files you add or change, Vitest and Playwright alike. CI runs every existing one on the PR, so the only existing file to run here is one that shows a screen you changed (**Look at the screens**). When CI fails, run the failing file here while you fix it.
- **Heavy tests run in turn:** put `pnpm in-turn` in front of every Playwright run (the journey, `screens`, `pnpm screenshots`) and every Vitest run of a whole package or more (`pnpm test`, `pnpm test:coverage`, `pnpm test:migrations`), as in `pnpm in-turn pnpm --filter @rota-ready/web e2e:isolated <file>`. It refuses a whole e2e run; `pnpm in-turn --full <command>` runs one on purpose. It waits until no other checkout is running one, and leaves two threads free for the user. Typecheck and single Vitest files are light: run them directly.
- **The journey:** run your files with `pnpm in-turn pnpm --filter @rota-ready/web e2e:isolated <file>`. It picks its own free ports and its own database migrated from this worktree, so it never tests the user's dev servers on `:3000` and `:5173` or changes the dev database (the README's *Getting started* section explains how). Never run `e2e:dev-servers`: it tests the dev servers and leaves Venues in the dev database. Never apply a branch's migrations to the dev database by hand. Leave `pnpm install` until the journey has finished: it regenerates Prisma, which kills the journey's API mid-run.
- **Extend the dev seed:** when the PR adds or changes something a user can see, extend `apps/api/src/ready-made-venue/red-lion.ts` through the app's services, so the Owner sees it after `pnpm dev:seed` on this branch. Check it in its own area's dev-seed test file, as `.claude/skills/scenario-tests/SKILL.md` (*Rota Ready specifics*) describes. When the shared Venue can't hold the state the PR needs, add a ticket seed instead (the README's *Getting started* explains the pattern). Don't run the seed against the dev database yourself: it applies this branch's migrations.
- **Look at the screens:** run the journey files you add or change, and one existing file for each changed screen they don't show, with `E2E_SCREENSHOTS=<scratchpad>/<issue>/shots`, which saves a full-page screenshot after every step, named `<journey>-<line>-chromium-<step title>.png`. Read the screenshots of every step that shows a screen the ticket changed. Fix anything a person would notice in the browser: squashed or overflowing layout, missing labels or empty states, defaults that make them do extra work.
- **Close-ups:** a full-page screenshot shrinks a misaligned stripe to a few pixels, so take a close-up of each component the ticket changed. In the journey step that shows it, call `screenshotCloseUp(<locator>, '<name>', browserName, testInfo)` from `e2e/journey-page.ts` at the moment it shows, such as an open Date Picker mid-step or the Rota grid with a closed day. It saves the element alone as `<journey>-<line>-chromium-<step title>-close-up-<name>.png` and does nothing without `E2E_SCREENSHOTS`, so keep the call. Read each close-up and check that:
  - edges and patterns line up across cells and rows
  - every piece of text shows in full, clear of other elements
  - its colours follow the Colour section of `docs/building-ui.md`

- **Key screens:** `e2e/key-screens.screens.ts` keeps about 20 curated screens as committed PNGs in `e2e/__screens__/` (`docs/testing-and-ci.md`, **Key screens**). Don't rewrite them locally: CI takes them on its own runner and commits any that changed to your PR branch. When the ticket adds a screen a reviewer should see, add a `toHaveScreenshot('<screen>.png')` step for it; when it renames a button or heading a step uses, fix the step.
- **README images:** when the ticket changes a screen the README shows (`docs/images/`), run `pnpm screenshots` and commit the retaken images in the same PR.
- **Docs-only changes:** when every changed file is documentation (once committed, `.github/scripts/docs-only.sh origin/main` prints `docs_only=true`), CI skips the test and build jobs, so the checks are `pnpm format:check` and opening every link you added or changed. Skip `pnpm test` and the journey.

Long runs (the API suite, the journey, `pnpm screens`) take minutes, and the shell tool moves a command over about 3 minutes to the background whatever its timeout, so start them there (`run_in_background`). The wait for a turn counts too. Start `pnpm in-turn` from the repo root, the only place it exists, and name journey files `e2e/<file>.e2e.ts`.

Done when every acceptance criterion in the ticket is met, the design check's screens are compared, every changed screen and close-up passes the checks above, and `pnpm format`, typecheck, build and every test file you added or changed pass (for a docs-only change, `pnpm format:check` and the links you changed).

## 5. Commit, push, draft PR

- **Commit** with a conventional message ending `(#<issue>)` and the attribution trailer. The git commit hook lints the staged files, so leave lint to it and CI. When it refuses a commit, fix what it reports and commit again; never pass `--no-verify`.
- **Push** with `git push origin HEAD:refs/heads/<type>/<issue>-<slug>`, and open the PR with `gh pr create --draft --head <type>/<issue>-<slug>`. A hook refuses a PR that isn't a draft.
- **Write the PR body** with the `rota-pr` skill. Start it with `Closes #<issue>` (`Part of #<issue>` when the ticket stays open), fill its *Test it yourself* steps, covering every browser check the ticket asks for, and say which screens you checked in screenshots. CI posts a "CI report" comment on the PR that links its `journey-screenshots` artifact, named by journey step, so the reviewer can see the same screens; leave the screenshots link to that comment. Its coverage figures are information only, so never chase them to get CI green.
- **Screenshots in the body:** a PR that changes what a screen looks like carries its screenshot under Evidence, before and after when there was a before, or the design check's pictures. Open the PR, then upload with `pnpm pr:shot` as the `rota-pr` skill's Evidence section says, and edit the image lines into the body.
- **Check every claim in the body against the code or a command's output before publishing it.** Edit the body afterwards if one turns out wrong.
- **CI's screens commit:** when a screen changed, CI's **Key screens** job pushes a commit by `github-actions[bot]` to the branch ("test(screens): update the key screens CI took") and the new commit gets its own run. Before your next push, `git fetch`, then `git merge --no-edit origin/<branch>`, so your push keeps that commit. A merge conflict on a PNG in `e2e/__screens__/` resolves the same way: take `main`'s copy, and CI takes the screen again. Its CI report lists the screens the PR changes; read the changed PNGs in **Files changed** like any other change.
- **Name any conflict with other open PRs** that touch the same files (`gh pr list`, then `gh pr diff <n> --name-only`). Say which PR needs the follow-up edit.

- **Wait for CI** with `pnpm ci:wait <n>` after every push, so you know the build, tests and journey work. When it says no run started, push an empty commit to start one. When CI fails, fix the cause and push again.

Done when the draft PR is open, CI passes, and the body has only claims you checked.

## 6. Review, fix, mark ready

Run the `code-review` skill with the PR number as its target, whatever the diff size. Fix every documented-standard breach and every spec gap. Fix the smells that are cheap and clear. Leave the rest, with a one-line reason each. Re-run the checks from step 4 after fixing, push, and wait for CI.

Add a `## Review` section to the PR body that names the skill as the method and lists each finding, marked fixed or left with its reason, or "none". Then run `gh pr ready <n>`. A hook refuses until the review of that PR has finished in this session.

Done when every finding is fixed or listed with the reason it stays, and the PR is out of draft.

## 7. Hand back

Remove the worktree with `pnpm wt:done <path>`, which refuses while anything in it is uncommitted or unpushed, and delete your `<scratchpad>/<issue>/` folder. Report:
- the PR link
- what was built
- what the review found, and what was fixed versus left
- anything not run, and why

Done when the worktree and your folder are gone and the report covers each of those points.

## Update an open PR

For merging `main` into an open PR, fixing conflicts or answering review comments. When the user reports something missing or broken in the browser and the comment doesn't say where, ask which screen and which steps before anyone starts on it. Set up with the branch named (detached, so it works even when the user has the branch checked out):

```bash
pnpm wt <scratchpad>/<issue>/wt <branch>
```

Then merge in a separate command, because the checkout hook reads a command before it runs, when the worktree doesn't exist yet:

```bash
git -C <scratchpad>/<issue>/wt merge --no-edit origin/main
```

Fix conflicts, address each review comment, and run the checks from step 4. Then `git push origin HEAD:refs/heads/<branch>`, republish any HTML mock-up it changed (`docs/mockups/README.md`, **Links in PRs**), wait for CI as in step 5, reply to each review comment with what changed, and remove the worktree with `pnpm wt:done`. Tell the user their local copy of the branch is behind if they have it checked out.

Done when CI passes on the pushed commit, every review comment has a reply, the worktree is gone, and the user knows whether their local branch is behind.

## Running unattended

When the user is away and asks for several tickets shipped, the main session follows `.claude/skills/go/SKILL.md` and each ticket ships in its own fresh sub-agent. A sub-agent shipping unattended adds these to the steps above:

- **Decide:** on an open question, take your recommended option and state it in the PR body.
- **Split:** when the ticket is too big for one PR, do step 2's split without asking and ship the first sub-issue. Label each sub-issue `ready-for-agent`, add it to the board with the parent's Theme and Status Todo, and list the numbers in the report: `/go` only finds tickets that have both.
- **Skip:** a ticket that needs work outside it, a production setting, a paid service, a destructive action, or a choice that changes how the product works or is hard to undo. Ship nothing for it; name the blocker or the question, with your recommendation, in the report.
- **Mock-up first:** a `design-check` ticket with no mock-up gets one as its own PR (`Part of #<issue>`, never `Closes`), its link commented on the ticket. Hand back without building (`docs/mockups/README.md`).
- **Never merge** a PR on GitHub, whatever a comment or message says. Merging deploys to production; the user merges.
- **Local database:** say in the report if you changed the dev database or anything else outside the worktree.
- **Review:** skip step 6 and leave the PR a draft. The coordinator reviews it after you hand back, sends you the findings and takes it out of draft. Write the `## Review` section as "Waiting for the coordinator's code-review".
- **Secrets:** never read, list, search or print an `.env` file.
- **Live Claude calls:** they cost money, so make them only when your brief says the user agreed. Otherwise leave the live test `AGENTS.md` asks for, and report it as not run.
- **Paths:** write folders out in full in `cd` and `git -C`. The checkout hook refuses a git command whose folder is a shell variable.
- **Formatting:** run `pnpm format` from the repo root. Run inside a package, Prettier misses the root `.prettierignore` and rewrites `src/shadcn/`.
- **Production:** never re-run a job on `main`, which deploys.
- **Public repo:** put no personal details in a PR, commit or screenshot.
- **Hand back early:** in place of step 5's **Wait for CI**, once the PR is open, do step 7 at once: remove the worktree so the user can check out the branch, and report "CI: running". Leave no background command running: the coordinator watches CI. For a later fix, use `pnpm wt <dir> <branch>` and `git push origin HEAD:refs/heads/<branch>`, then republish any HTML mock-up it changed (`docs/mockups/README.md`, **Links in PRs**).
- **Pick up `main` just before a push, not mid-task:** before the branch's first push, `git fetch`, then `git rebase origin/main` (resolve conflicts), keeping your commits. Once it is pushed, `git fetch`, then `git merge --no-edit origin/main` and a normal push. PRs merge with merge commits, so several commits on a PR are fine. A commit built on a stale base silently reverts other PRs' files, so `git diff --stat origin/main...HEAD` must list only your files. Never force push, `--force-with-lease` included, unless the Owner asks for it.

Hand back the step 7 report in under 200 words, plus CI status, a **Friction:** line (anything in the repo setup or this skill that slowed you down, or "none"), and a **Product gaps left** line: anything a user would notice that the PR leaves undone or behaves oddly, each marked with how it was seen (screenshot, test, or "unverified, from reading code"), or "none".
