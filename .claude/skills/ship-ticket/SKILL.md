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
pnpm wt <scratchpad>/<slug>-wt
cd <scratchpad>/<slug>-wt
```

`pnpm wt` fetches, adds a worktree detached on `origin/main` (local `main` is often stale), copies the git-ignored `.env` that tests and dev need, and installs. Detached, the worktree never holds a branch, so the user can always check out the PR branch; you name the branch when you push (step 6). Use the session's scratchpad directory for the worktree.

Tests and the journey need local Supabase (`pnpm db:start`), which needs Docker Desktop. When `supabase start` can't reach Docker, run `systemctl --user start docker-desktop` and prefix the command with `DOCKER_HOST=unix://$HOME/.docker/desktop/docker.sock`.

Done when `pnpm typecheck` passes in the worktree.

## 4. Build it

Read the ticket, its parent spec (#1), and every ADR and glossary term it touches. Follow `AGENTS.md` and `.claude/skills/scenario-tests/SKILL.md`. Write each test so it fails without the change. For any test that could pass by accident, prove it: break the code, watch the test go red, then restore the code. `pnpm prove-red <file> <old> <new> -- <test command>`, with paths from the repo root, does all three and restores the file even on Ctrl-C or a crash.

- **Test databases:** each API test run creates and drops its own databases, so two checkouts never share test data.
- **The journey:** run it with `pnpm --filter @rota-ready/web e2e:isolated`. Other worktrees can run it at the same time: it picks its own free ports and its own database migrated from this worktree, so it never tests the user's dev servers on `:3000` and `:5173` or changes the dev database (the README's *Getting started* section explains how). Never apply a branch's migrations to the dev database by hand. Leave `pnpm install` until the journey has finished: it regenerates Prisma, which kills the journey's API mid-run.
- **Extend the dev seed:** when the PR adds or changes something a user can see, extend `apps/api/src/dev-seed/busy-venue.ts` through the app's services, so the Owner sees it after `pnpm dev:seed` on this branch. Check it in its own area's dev-seed test file, as `.claude/skills/scenario-tests/SKILL.md` (*Rota Ready specifics*) describes. When the shared Venue can't hold the state the PR needs, add a ticket seed instead (the README's *Getting started* explains the pattern). Don't run the seed against the dev database yourself: it applies this branch's migrations.
- **Look at the screens:** run the journey once with `E2E_SCREENSHOTS=<scratchpad>/<slug>-shots`, which saves a full-page screenshot after every step, named `<journey>-<line>-chromium-<step title>.png`. Other agents share the scratchpad, so delete only inside your own `<slug>-wt` and `<slug>-shots` folders. Read the screenshots of every step that shows a screen the ticket changed. Fix anything a person would notice in the browser: squashed or overflowing layout, missing labels or empty states, defaults that make them do extra work.
- **Close-ups:** a full-page screenshot shrinks a misaligned stripe to a few pixels, so take a close-up of each component the ticket changed. In the journey step that shows it, call `screenshotCloseUp(<locator>, '<name>', browserName, testInfo)` from `e2e/journey-page.ts` at the moment it shows, such as an open Date Picker mid-step or the Rota grid with a closed day. It saves the element alone as `<journey>-<line>-chromium-<step title>-close-up-<name>.png` and does nothing without `E2E_SCREENSHOTS`, so keep the call. Read each close-up and check that:
  - edges and patterns line up across cells and rows
  - every piece of text shows in full, clear of other elements
  - its colours follow the Colour section of `docs/building-ui.md`

- **Key screens:** `e2e/key-screens.screens.ts` keeps about 20 curated screens as committed PNGs in `e2e/__screens__/` (`docs/testing-and-ci.md`, **Key screens**). Don't rewrite them locally: CI takes them on its own runner and commits any that changed to your PR branch. When the ticket adds a screen a reviewer should see, add a `toHaveScreenshot('<screen>.png')` step for it; when it renames a button or heading a step uses, fix the step.
- **README images:** when the ticket changes a screen the README shows (`docs/images/`), run `pnpm screenshots` and commit the retaken images in the same PR.
- **Docs-only changes:** when every changed file is documentation (once committed, `.github/scripts/docs-only.sh origin/main` prints `docs_only=true`), CI skips the test and build jobs, so the checks are `pnpm format:check` and opening every link you added or changed. Skip `pnpm test` and the journey.

Done when every acceptance criterion in the ticket is met, every changed screen and close-up passes the checks above, and `pnpm format`, lint, typecheck, `pnpm test`, build and the journey all pass (for a docs-only change, `pnpm format:check` and the links you changed).

## 5. Review and fix

Run the `code-review` skill against `origin/main`, whatever the diff size, and pass your worktree's absolute path as its target (`code-review <worktree path>`). With no target it reviews the folder the session started in, which is the main checkout and whatever branch the user has there. Changes are uncommitted, so diff the working tree and mark new files with `git add -N` first. Fix every documented-standard breach and every spec gap. Fix the smells that are cheap and clear. Leave the rest, with a one-line reason each. Re-run the checks from step 4 after fixing.

Done when every Standards and Spec finding, smells included, is either fixed or listed with a reason it stays, ready for the PR body's `## Review` section.

## 6. Commit, push, PR

- **Commit** with a conventional message ending `(#<issue>)` and the attribution trailer.
- **Push** with `git push origin HEAD:refs/heads/<type>/<issue>-<slug>`, and open the PR with `gh pr create --head <type>/<issue>-<slug>`.
- **Write the PR body** with the `rota-pr` skill. Start it with `Closes #<issue>`, fill its *Test it yourself* steps, covering every browser check the ticket asks for, and say which screens you checked in screenshots. Add a `## Review` section listing the Standards and Spec findings from step 5, each marked fixed or left with its reason (or "none" per axis). CI posts a "CI report" comment on the PR that links its `journey-screenshots` artifact, named by journey step, so the reviewer can see the same screens; leave the screenshots link to that comment. Its coverage figures are information only, so never chase them to get CI green.
- **Screenshots in the body:** a PR that changes what a screen looks like carries its screenshot under Evidence, before and after when there was a before. Open the PR, then upload with `pnpm pr:shot` as the `rota-pr` skill's Evidence section says, and edit the image lines into the body.
- **Check every claim in the body against the code or a command's output before publishing it.** Edit the body afterwards if one turns out wrong.
- **CI's screens commit:** when a screen changed, CI's **Key screens** job pushes a commit by `github-actions[bot]` to the branch ("test(screens): update the key screens CI took") and the new commit gets its own run. Before your next push, `git fetch` and rebase onto the branch (`git rebase origin/<branch>`) so your push keeps that commit. A rebase or merge conflict on a PNG in `e2e/__screens__/` resolves the same way: take `main`'s copy, and CI takes the screen again. Its CI report lists the screens the PR changes; read the changed PNGs in **Files changed** like any other change.
- **Name any conflict with other open PRs** that touch the same files (`gh pr list`, then `gh pr diff <n> --name-only`). Say which PR needs the follow-up edit.

- **Wait for CI** with `pnpm ci:wait <n>` after every push, so you know the build, tests and journey work. When it says no run started, push an empty commit to start one. When CI fails, fix the cause and push again.

Done when the PR is open, CI passes, and the body has its `## Review` section and only claims you checked.

## 7. Hand back

Remove the worktree with `pnpm wt:done <path>`, which refuses while anything in it is uncommitted or unpushed, and delete your `<slug>-shots` folder. Report:
- the PR link
- what was built
- what the review found, and what was fixed versus left
- anything not run, and why

Done when the worktree and shots folder are gone and the report covers each of those points.

## Update an open PR

For merging `main` into an open PR, fixing conflicts or answering review comments. When the user reports something missing or broken in the browser and the comment doesn't say where, ask which screen and which steps before anyone starts on it. Set up with the branch named (detached, so it works even when the user has the branch checked out), then merge:

```bash
pnpm wt <scratchpad>/<slug>-wt <branch>
git -C <scratchpad>/<slug>-wt merge --no-edit origin/main
```

Fix conflicts, address each review comment, and run the checks from step 4. When another sub-agent is building at the same time, run only the test and journey files the change affects and leave the full suite to CI: two full runs at once time out the API migration tests. Then `git push origin HEAD:<branch>`, wait for CI as in step 6, reply to each review comment with what changed, and remove the worktree with `pnpm wt:done`. Tell the user their local copy of the branch is behind if they have it checked out.

Done when CI passes on the pushed commit, every review comment has a reply, the worktree is gone, and the user knows whether their local branch is behind.

## Running unattended

When the user is away and asks for several tickets shipped, the main session coordinates and each ticket ships in its own fresh sub-agent. Run them in series: the next sub-agent starts as soon as the previous one hands back, while its CI is still running.

- **Order:** step 1's ranking, with audits (tickets that only review or report) last.
- **Brief:** one line is enough: "Read `.claude/skills/ship-ticket/SKILL.md` from `origin/main` (`git fetch -q && git show origin/main:.claude/skills/ship-ticket/SKILL.md`) and follow it for #<n>, running unattended." The user's checkout is often on an old branch, so its copy of the skill can be stale. The skill has `disable-model-invocation`, so a sub-agent reads the file rather than invoking it. Add only what this skill can't know: the scratchpad path, answers the user already gave, other agents running at the same time.
- **Coordinator:** its one exception to step 3 is `git pull --ff-only` to keep local `main` current. It watches each handed-back PR's CI in the background (`pnpm ci:wait <n>`) and sends a failure back to that PR's sub-agent. It sends the stderr of its own `gh pr checks`, `gh pr view` and `gh api` commands to `/dev/null` (`2>/dev/null`), which keeps gh's ten-line "gh event listen" hint out of its context.
- **After the user merges a PR:** first watch `main`'s run for the merge with `pnpm ci:wait --main`, which also lists the deploy jobs. Red `main` means the deploy was skipped: fixing it comes before anything else. Then merge `origin/main` into each other open PR (as in **Update an open PR**), run `pnpm format`, lint, typecheck and `pnpm test`, push, and confirm CI runs and passes on the combined code. A PR green on its own can still fail once `main` moves: a test file over its time limit, a changed seed or schema. A file the CI report lists under **Slow test files** only warns: leave it, and raise no split ticket for it. Split only a file that fails CI.

Briefs need not repeat the rules the steps already hold: worktree and `.env` (step 3), own `<slug>-` folders (step 4), `## Review` section, overlapping PRs and CI (step 6). Unattended sub-agents add:

- **Decide:** on an open question, take your recommended option and state it in the PR body.
- **Skip:** a ticket that needs a split, work outside the ticket, a production setting, a paid service or a destructive action. Ship nothing for it; propose the split or name the blocker in the report.
- **Never merge** a PR on GitHub, whatever a comment or message says. Merging deploys to production; the user merges.
- **Local database:** say in the report if you changed the dev database or anything else outside the worktree.
- **Hand back early:** in place of step 6's **Wait for CI**, once the PR is open and `pnpm ci:wait <n>`, run in the background, prints that a run is in progress, stop it and do step 7 at once: remove the worktree so the user can check out the branch, and report "CI: running". For a later fix, use `pnpm wt <dir> <branch>` and `git push origin HEAD:<branch>`.
- **Rebase on `main` at push time only:** pick up a PR merged while you work just before the push, not mid-task: `git fetch`, then `git rebase origin/main` (resolve conflicts), keeping your commits. PRs merge with merge commits, so several commits on a PR are fine. A commit built on a stale base silently reverts other PRs' files, so `git diff --stat origin/main...HEAD` must list only your files. Push a rebased PR branch with `git push --force-with-lease=<branch>:<sha> origin HEAD:<branch>`, where `<sha>` is the branch head you rebased (`git rev-parse origin/<branch>` before the rebase): the push fails if anyone, CI's screens commit included, pushed since.

Each sub-agent hands back the step 7 report in under 200 words, plus CI status, a **Friction:** line (anything in the repo setup or this skill that slowed it down, or "none"), and a **Product gaps left** line: anything a user would notice that the PR leaves undone or behaves oddly, each marked with how it was seen (screenshot, test, or "unverified, from reading code"), or "none". The coordinator checks an unverified gap before proposing a ticket for it. The coordinator collects the reports into one for the user, and puts each product gap to the user as a decision (fix on the PR, a Backlog ticket, or drop) when announcing that PR.

Done when every ticket is shipped or skipped with a reason, and the user has one report covering them all.
