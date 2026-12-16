---
name: coordinate
description: Run a queue of tickets unattended, one sub-agent each, reviewing every PR and keeping main deployable.
disable-model-invocation: true
---

# Coordinate a batch

The main session coordinates; each ticket ships in a fresh sub-agent that follows `.claude/skills/ship-ticket/SKILL.md`. The coordinator never builds a ticket itself. It keeps three things true all session: **main is green**, every PR is **reviewed**, and every PR's CI is **watched to the end**.

Send the stderr of your own `gh` commands to `/dev/null` (`2>/dev/null`), which keeps gh's ten-line "gh event listen" hint out of context. Wait for CI only with `pnpm ci:wait <n>` or `pnpm ci:wait --main`, run in the background: it waits through "no checks reported" and follows a new head commit (CI's screens commit gets no run of its own).

## 1. Start

1. `git pull --ff-only` in the main checkout, its one allowed change, so local `main` is current.
2. `pnpm ci:wait --main`. Red `main` means the last merge's deploy was skipped: report it to the user before anything else.
3. `gh pr list` and the queue the user agreed. Order it by ship-ticket step 1's ranking, audits last.

Done when main's state is known and you can name the next ticket.

## 2. Launch one sub-agent

Run sub-agents in series, one at a time: the machine has 14 GB of RAM. The next starts as soon as the previous one hands back, while its CI still runs.

The brief is one line plus what ship-ticket can't know: "Read `.claude/skills/ship-ticket/SKILL.md` from `origin/main` (`git fetch -q && git show origin/main:.claude/skills/ship-ticket/SKILL.md`) and follow it for #<n>, running unattended." Add the scratchpad path, answers the user already gave, the open PRs it may overlap, and a stacked base when it builds on an unmerged PR (at most one PR stacked at a time; it opens as a draft).

Done when the sub-agent is running.

## 3. On hand-back

1. Stop the sub-agent if it left background work running.
2. **Review** the PR: run `code-review` with the PR number as its target. Send every Standards and Spec finding back to the same sub-agent to fix, and have it fill the PR's `## Review` section. Check each unverified product gap before proposing a ticket for it.
3. **Watch** its CI: `pnpm ci:wait <n>` in the background. On a failure, read the failing job's log (`gh api --allow-escape-sequences repos/{owner}/{repo}/actions/jobs/<id>/logs`) and send the cause to the sub-agent. A file the CI report lists under **Slow test files** only warns: leave it. Split only a file that fails CI.
4. Move the ticket's board Status to In Review.

Done when the review findings are fixed or listed, and CI on the PR's latest commit ended green or its failure is with the sub-agent.

## 4. After the user merges a PR

1. `pnpm ci:wait --main`, which also lists the deploy jobs. Red `main` comes before everything else: find the cause. A re-run of main's failed jobs deploys to production, so ask the user before starting one.
2. Merge `origin/main` into each other open PR (ship-ticket, **Update an open PR**), and watch each one's CI. A PR green on its own can still fail once `main` moves.
3. Move the merged ticket to Done.

Done when `main` is green and deployed, and every open PR is green on top of it.

## 5. Report

Collect the sub-agents' reports into one for the user: each PR, its review findings, its CI state, and each product gap as a decision (fix on the PR, a Backlog ticket, or drop).

Done when the user has one report covering every ticket, shipped or skipped with a reason.
