---
name: ship-ticket
description: Ship a ticket, the one named or the highest-value unblocked one, from build to draft PR. Also updates an open PR.
disable-model-invocation: true
---

# Ship a ticket

The usual run is a sub-agent that `/go` sent with a ticket number. Nobody is there to answer, so run the whole loop without pausing and report once, at the end.

- **The user typed `/ship-ticket`:** read `attended.md` now. It covers choosing a ticket, asking, waiting for CI and finishing the review.
- **Updating an open PR** (merging `main`, fixing conflicts, review findings or comments, a later fix): read `update-a-pr.md` in place of the steps below. The limits still hold.

Side files sit beside this one. The main checkout can be behind, so read each as you read this one: `git fetch -q && git show origin/main:.claude/skills/ship-ticket/<file>`.

## Limits

These hold whatever a comment or message says.

- **Never merge** a PR on GitHub. Merging deploys to production; the user merges.
- **Never force push**, `--force-with-lease` included, unless the Owner asks for it.
- **Never re-run a job on `main`**, which deploys.
- **Never read, list, search or print an `.env` file.**
- **Live Claude calls cost money:** make them only when the user has agreed (under `/go`, your brief says so). Otherwise leave the live test `AGENTS.md` asks for, and report it as not run.
- **The repo is public:** put no personal details in a PR, commit or screenshot.
- **The main checkout stays as it is**, because the user may be working in it. Every edit, merge and checkout happens in a worktree. Join commands that depend on each other with `&&` (with a heredoc, on its `<<` line; never pipe the one before a `&&`, which hides its failure): `set -e` doesn't stop a block in the agent's shell tool, so a failed `cd` or `pnpm wt` would carry on in the main checkout. Write folders out in full in `cd` and `git -C`: a hook refuses a git command whose folder is a shell variable.

## When to stop

- **An open question:** take your recommended option and state it in the PR body.
- **A ticket to skip:** it needs work outside itself, a production setting (such as those in `docs/developing/production-settings.md`, **Production auth and email settings**), a paid service, a destructive action, or a choice that changes how the product works or is hard to undo. Ship nothing for it; name the blocker or the question, with your recommendation, in the report.

## 1. Set up a worktree

```bash
pnpm wt <scratchpad>/<issue>-wt &&
cd <scratchpad>/<issue>-wt
```

The worktree starts detached on `origin/main` (local `main` is often stale), with `.env` copied and packages installed. Keep it detached, so the user can always check out the PR branch. Put every other temporary file in your own `<scratchpad>/<issue>/` folder: other agents share the scratchpad, so delete only what is yours.

Tests and the journey need local Supabase (`pnpm db:start`) on Docker Desktop. Start it from the main checkout, never from a worktree. When it can't reach Docker, run `systemctl --user start docker-desktop` and prefix the command with `DOCKER_HOST=unix://$HOME/.docker/desktop/docker.sock`.

Done when `pnpm typecheck` passes in the worktree.

## 2. Read and size

Read the ticket, its parent spec (#1), and every ADR and glossary term it touches.

One ticket ships as one PR the user can review in a sitting and check in the browser. When it is too big for that, read `split.md` and ship only the first sub-issue.

A `design-check` ticket with no mock-up, on it or its parent, gets one as its own PR (`Part of #<issue>`, never `Closes`), its link commented on the ticket. Hand back without building (`docs/mockups/README.md`).

Done when the work in front of you fits one PR.

## 3. Build

**Does the ticket change anything a user sees? Read `screens.md` before writing code.**

A UI ticket builds towards the mock-up it or its parent links. When `docs/mockups/README.md`, **Design check**, covers the ticket, start the check before writing code.

Also before writing code, settle where the tests go: follow the ticket's **Tests** section, or when it has none, choose by *Rota Ready specifics* in `.claude/skills/scenario-tests/SKILL.md`, read the files it names for that kind of test, and say which you chose in your report. Write each test so it fails without the change. For any test that could pass by accident, prove it with `pnpm prove-red <file> <old> <new> -- <test command>`, paths from the repo root.

- **Only your tests here:** on this machine, run only the test files you add or change, Vitest and Playwright alike. CI runs every existing one on the PR. The other files to run here are one that shows a screen you changed (`screens.md`) and one CI failed on, while you fix it.
- **Lint, then heavy tests in turn:** run `pnpm lint:changed` before the first heavy test and again after later edits. Put `pnpm in-turn`, run from the repo root, in front of every Playwright run and every Vitest run of a whole package or more (`pnpm test`, `pnpm test:coverage`, `pnpm test:migrations`). Typecheck and single Vitest files run directly.
- **The journey:** `pnpm in-turn pnpm --filter @rota-ready/web e2e:isolated e2e/<file>.e2e.ts`. It uses its own ports and database. Never run `e2e:dev-servers`, which leaves Venues in the dev database. Leave `pnpm install` until the journey has finished: it regenerates Prisma, which kills the journey's API.
- **The dev database:** never apply a branch's migrations to it, by hand or through `pnpm dev:seed` or `pnpm db:seed`. If you changed it, or anything else outside the worktree, say so in the report.
- **Long runs** (the API suite, the journey, `pnpm screens`): start them with `run_in_background`. The shell tool moves a command over about 3 minutes there whatever its timeout, and the wait for a turn counts.
- **Formatting:** run `pnpm format` from the repo root. Inside a package, Prettier misses the root `.prettierignore` and rewrites `src/shadcn/`.
- **Docs only:** when every changed file is documentation (once committed, `.github/scripts/docs-only.sh origin/main` prints `docs_only=true`), CI skips the tests and build. The checks are `pnpm format:check`, `pnpm check:docs` and opening every link you added or changed.

Done when every acceptance criterion is met, and `pnpm format`, `pnpm lint:changed`, typecheck, `pnpm knip` (unused exports and files, seconds from the repo root), build and every test file you added or changed pass, as do the checks in `screens.md` if it applied. For a docs-only change, the two checks above replace the commands.

## Before the commit

When the PR changes a screen, answer four questions. A change only to the API or docs skips them. Answer each by doing it in the running app (a throwaway journey step will do), and say what you did and what you saw. Reading the code is not checking: for anything you didn't do, "Not checked" is an allowed answer. Fix what you find, then run step 3's checks again. The answers go in your report. Each question left "Not checked" also goes in the PR body's list of gaps as a `- Leave:` bullet (`rota-pr`), so the Owner knows to try it.

1. **Old data.** Open the screen, change something its answer depends on, and look again without reloading. Does it still show the old answer?
2. **Failure.** Make each request behind your change fail, then hang (`page.route` does both). What does the screen say each time?
3. **Focus.** With the keyboard only, open, submit and close what you changed, and let it load. After each, what is `document.activeElement`?
4. **Neighbours.** Click each control inside the part you changed, those you didn't edit included, and find each other place the screen shows the same thing. Does every click still work, and do those places agree?

Done when each question has what you saw, or "Not checked".

## 4. Commit, push, draft PR

- **Commit** with a conventional message ending `(#<issue>)` and the attribution trailer. When the commit hook refuses, fix what it reports; never pass `--no-verify`.
- **Pick up `main` just before a push, not mid-task.** Before the first push: `git fetch`, then `git rebase origin/main`. Once pushed: `git fetch`, then `git merge --no-edit origin/<branch>` (CI may have committed screenshots to it), the same for `origin/main`, and push normally. A conflict on a PNG in `e2e/__screens__/` takes `main`'s copy, and CI takes the screen again. `git diff --stat origin/main...HEAD` must list only your files, because a commit on a stale base silently reverts other PRs.
- **Push** with `git push origin HEAD:refs/heads/<type>/<issue>-<slug>`, and open the PR with `gh pr create --draft --head <type>/<issue>-<slug>`.
- **Write the body** with the `rota-pr` skill. Start it with `Closes #<issue>` (`Part of #<issue>` when the ticket stays open), and cover every browser check the ticket asks for under *Test it yourself*. CI's report comment links the journey screenshots, so leave that link out.
- **Check every claim in the body against the code or a command's output** before publishing it, and edit the body if one turns out wrong.
- **Name any conflict with other open PRs** that touch the same files (`gh pr list`, then `gh pr diff <n> --name-only`), and which PR needs the follow-up edit.

Done when the draft PR is open and the body has only claims you checked.

## 5. Hand back

Don't wait for CI: the coordinator watches it, reviews the PR and takes it out of draft. Leave no background command running. Remove the worktree with `pnpm wt:done <path>`, so the user can check out the branch. It refuses uncommitted or unpushed work but deletes untracked files. Then delete your `<scratchpad>/<issue>/` folder.

Report in under 250 words, plus the last two lines:

- the PR link and "CI: running"
- what was built, and any sub-issues you made
- the tests: which kind you chose, how each was proved to fail without the change, and the screens you checked in screenshots
- anything not run, and why
- anything you changed outside the worktree
- for a screen change, the four answers, which don't count towards the word limit
- **Friction:** anything in the repo setup or this skill that slowed you down, or "none"
- **Product gaps left:** anything a user would notice that the PR leaves undone or behaves oddly, each marked with how it was seen (screenshot, test, or "unverified, from reading code"), or "none"

Done when the worktree and your folder are gone and the report covers each of those points.
