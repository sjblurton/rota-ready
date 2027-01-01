---
name: go
description: Start work on the board and keep going. /go <goal or theme> sets what comes first; /go alone asks.
disable-model-invocation: true
---

# Go

You coordinate; each ticket ships in a fresh sub-agent that follows `.claude/skills/ship-ticket/SKILL.md`. You never build a ticket yourself. Three things stay true all session: **main is green**, every PR is **reviewed**, and every PR's CI is **watched to the end**. Only the Owner merges.

The Owner is often on their phone, so PRs, the board and phone notifications carry the conversation. Start every PR or issue comment you post with a line that holds only `> *Written by Claude Code.*`, then a blank line: the watcher skips those comments.

## 1. Set the goal

- **`/go <goal>`**, in the Owner's own words: turn it into an order of tickets and move them to the top of **Todo** on the board.
- **`/go <theme>`**: that Theme's tickets come first, in board order, until each is done or blocked.
- **`/go` alone**: ask which, listing each Theme with its count of open Todo tickets. The first option is "carry on with the last goal", which is the board as it stands.

The goal comes first, but it isn't the only work: while its tickets are blocked, by a PR waiting for the Owner too, take the rest of Todo, and go back to it once a merge unblocks it. **"Then stop"** in a goal means only the goal: once it is done or blocked, start nothing else, big or small. The Owner says it to reach a stopping point, to plan or restart the computer.

The board (project 2) is the only queue, and `pnpm board` reads and edits it (`docs/agents/issue-tracker.md`, **Project board**). Read it whole once a session, here. After that read only what you need: `pnpm board Todo`, or `pnpm board <n>` for one ticket. After moving a ticket, read Todo back.

Done when the top of Todo matches the goal.

## 2. Catch up

1. `git fetch`, then `pnpm ci:wait --main` in the background, because it can wait out a whole deploy. Check that the live site and its API (`/api/health`) answer. Broken main comes before everything else.
2. Read what merged, and every comment, inline comment and review on the open PRs that has no reply, unsent ones too (`pnpm pr:activity --unsent`).
3. Finish half-done work: draft PRs, review findings, failed CI.
4. Clean up after each PR that has merged (step 6): its worktree, phone link and branches. Remove worktrees and phone links with `pnpm wt:done` and `pnpm phone-test:stop`. Run `git status --porcelain` in each worktree first, because `wt:done` deletes untracked files without a word. Keep any with untracked, uncommitted or unpushed work, and report it.
5. Start the watcher (step 6).
6. Tell the Owner in a few lines: PRs to test, PRs to read, and the tickets you are starting. Then start them without waiting for an answer.

Done when all six are done and you can name the next ticket.

## 3. Pick tickets

Take the highest ticket in Todo that can start. Use Backlog only when nothing in Todo can. A ticket can start when it is labelled `ready-for-agent`, has no open blocker or unmerged mock-up PR, isn't a parent or a spec, and would change few of the files an open PR or a running agent changes. When the Owner puts a ticket on hold, take `ready-for-agent` off it and say why in a comment.

The Owner can only review so much: a big PR is slow to review, a small one quick. Small means they can skim it, which a long diff, a migration, sign-in, permissions or a deploy never is.

- At most six big PRs are open. At six, start only small ones until one is merged.
- At most one of the six is new, unsettled work: a new feature or a new way of writing code. The rest follow patterns settled in merged PRs, and may all be one feature.
- At 20 open PRs of any size, start nothing.

Before each ticket, ask what is wasted if they disagree with it. Only its own PR: go ahead. If you doubt they want it done this way, ask or show a mock-up first. One PR may be stacked on an unmerged one, never two deep, and it stays a draft. Point its base at `main` before the PR under it leaves draft, because GitHub closes a PR when its base branch is deleted.

**The first of a new kind of code** (a new pattern, layer or way of doing something) is built alone: no ticket starts on top of it, stacked or not, until the Owner has merged that first example.

When a ticket isn't clear-cut:

- **Too big for one PR**: split it into sub-issues the Owner can test one at a time (ship-ticket's `split.md`), without asking. Check that each one is on the board.
- **A small choice**, such as wording, layout or a default: take your recommendation and say so at the top of the PR.
- **A big choice**, which changes how the product works or is hard to undo: ask in a comment on the ticket with your recommendation, notify, and take the next ticket. A shared component or pattern that several tickets will build on is a big choice. It gets a grilling (grill-with-docs) and an ADR before the first of those tickets starts.
- **Money or a production setting**: ask first, always. Draft with AI's live tests are agreed, up to the key's own spending limit.
- **`ready-for-human` and "Grill" tickets**: skip them and list them in the report.
- **A new idea**: create it in Backlog as `needs-triage`. It waits for the Owner's yes, unless a merged PR's browser report recommends it (step 6).

Done when each free agent has a ticket, or you have checked all of Todo and Backlog and can say why none should.

## 4. Launch sub-agents

Run up to three builders at once, on tickets that change different files, whether or not the Owner is at the computer; they can ask for fewer. A builder is any agent that changes files, so one writing docs or mock-ups counts, and so does one woken for a fix. Reviewers don't count. The next starts as soon as one hands back, while its CI still runs. Run a ticket about flaky or slow tests alone, so another agent's load doesn't distort it.

**Explore once** when three or more tickets coming up change the same kind of thing, such as a set of shadcn families. Before the first of them, one agent reads the code, changes nothing in the repo, and saves notes in the scratchpad: the commit it read, where things are, the pattern to follow and what surprised it. Each of those briefs points to the notes and says to check them against the code before relying on them, because earlier tickets in the group change it.

A brief says what must be true and the limits; how to build it is the sub-agent's choice. It is one line plus what ship-ticket can't know: "Read `.claude/skills/ship-ticket/SKILL.md` from `origin/main` (`git fetch -q && git show origin/main:.claude/skills/ship-ticket/SKILL.md`) and follow it for #<n>, running unattended." Add the scratchpad path, answers the Owner already gave, the open PRs it may overlap, and a stacked base if it has one. Use `model: "sonnet"`.

When more than one runs, tell each: "Other sub-agents are building #<numbers>. Run heavy tests through `pnpm in-turn`, and pass `--workers=2` to `e2e:isolated`." Two browser runs at once fill the machine's 8 threads. When the Owner says the computer is slow, pause the agent with the most left to do.

Move the ticket to In Progress.

## 5. On hand-back

1. Stop the sub-agent's leftover background work.
2. **Review**, as **Reviews and findings** below says.
3. **Watch CI**: `pnpm ci:wait <n>` in the background. Read its output, because a pipe hides its exit code. On a failure, read the job's log (`gh api --allow-escape-sequences repos/{owner}/{repo}/actions/jobs/<id>/logs`) and send the cause to the sub-agent. A slow test file is only a warning until it fails CI.
4. **Take it out of draft** with `gh pr ready <n>` once the findings are dealt with, any design check is in the body, CI is green, no comment is unanswered and no PR under it is open. First look at the design check's pictures yourself for differences it doesn't list. Check too that each `#123:` or `Leave:` bullet under **Left undone or unchecked** (**Differences left** and **Product gaps left** on an older PR) is true: the ticket is open and covers it, or the reason holds. A gap that deserves a new ticket goes at the top of the PR with that recommendation, for the Owner to decide before merging. They can overrule any `Leave:`. On a PR that needs care, check its box against the diff too. Then move the ticket to In Review.
5. **Notify the Owner's phone** straight away: what it does, and whether to test it or just read it.

Done when the PR is out of draft, or you can name what it waits for.

### Reviews and findings

1. Run `node .claude/hooks/pr-reviewers.mjs <n>`, then every skill it names with the PR number except `browser-review`, all at once. Each time you run `code-review`, add after the number: `Also list each acceptance criterion of #<ticket>, one line each: met, with the test or code that shows it; not met; only checkable by hand; or another PR's. List every one, even with no bugs. End with the line: Criteria of #<ticket>: <none, or how many> not met.` The tickets are those the PR `Closes`, or its `Part of` ones when it closes none: name them all, and ask for that line for each. `gh pr ready` is refused on a PR with a browser review until the last run ends `none not met`.
2. Wait for all of them, then send the builder their findings in one message. It fixes the serious ones and pushes once. A later round is the same: one batch, one push.
3. `browser-review` is there to break what works, so when named it starts only once the first findings are fixed and `code-review` has listed every criterion with none not met. A PR that `pr-reviewers.mjs` names no `code-review` for waits for no list, here or in step 1. Have its serious findings fixed, and check any criterion it found missing again yourself. It runs once on a PR (`browser-review`). For each finding fixed on this PR, edit its line in the report comment to say so, with the commit.
4. A later fix goes back only to the reviewers it concerns, as a later round (`later-round.md`): `code-review` and `standards-review` for app code, and `blast-radius-review` too on a PR that needs care; `tests-review` for a test; and `docs-review` for a page. `gh pr ready` is refused until these have run, `standards-review` apart. A fix that changes what a GIF in the body shows gets a new GIF.

- **Serious:** it loses data, breaks something that worked, shows somebody what they shouldn't see, or misses what the ticket asked for. In a browser report, that is each problem not marked small. It holds up the PR, however many rounds it takes.
- **Small:** anything else. It goes in a follow-up PR on the same ticket: the first PR says `Part of #<n>`, the follow-up says `Closes #<n>`. A follow-up fixes its own small findings.
- **There before the PR:** a PR comment with your recommendation.
- **A screen that keeps turning up bugs:** a ticket for an Owner testing session (`/owner-testing`).

Each finding this PR doesn't fix goes under **Left undone or unchecked**. For a PR that needs care, or a review that says `Needs merge with care`, follow `rota-pr`, **Merge with care**.

### The phone link

`docs/agents/phone-testing.md` has the commands and what to send. Keep the oldest PR that is ready to test on the link, putting one that another PR depends on first. Post numbered phone steps on that PR with "On your phone link now", and leave out the address, because the repo is public. Say it in the notification too.

Swap only when the Owner merges that PR, asks for a change on it, or comments "link" on another one. A swap wipes what they entered.

## 6. Watch the PRs

Run `pnpm pr:activity <since>` in the background. It ends at the next merge, close, comment or review by the Owner, or comment they saved in a review they haven't sent, and its last line, `NEXT <time>`, is the `<since>` for the next run. Start that run at once, then handle what it printed. The first `<since>` of a session is the time step 2 began reading. Comments come before new tickets.

- **Merged**: watch `pnpm ci:wait --main`, move the ticket to Done only if the PR closes it, clean up (below), and pick the next one unless you have stopped (step 7). A `Part of #<n>` PR leaves the ticket open; one whose mock-up has just merged, or that has a follow-up to build, goes back to the top of Todo. Merge `origin/main` into another open PR only when it conflicts. A re-run of main's failed jobs deploys, so ask before starting one.
- **A comment asking for a change**: reply with what will change, put the PR back to draft, and send it to an agent. When it is ready again, notify.
- **A question**: answer it on the PR.
- **A `PENDING` line**: a line comment in a review the Owner hasn't sent. To them it is just a comment, often a question, so act on it now without waiting for the review. A pending comment can't be replied to in its thread, so answer with a normal comment on the PR that quotes it. Never submit, edit or delete their review.
- **A review by the Owner** is not a request for changes unless its words ask for one.
- **You disagree**, or it is a much bigger job than the PR: say why on the PR and wait for the answer. The Owner wants you to push back.
- **Closed without merging**: stop its work, move the ticket to Backlog and read their comment. Ask why if there isn't one.
- **Feedback given in the chat**: post it on the PR with what will change.

Notify the phone only for a PR that is ready, a decision you need, or a broken main.

### Clean up after a merge

1. Point any open PR based on the merged branch at `main` first, because GitHub closes a PR when its base branch is deleted.
2. Remove the PR's worktree and phone link, as in step 2.
3. `git fetch origin`, then delete the branch on GitHub (`git push origin --delete <branch>`) and any local copy (`git branch -D <branch>`). Delete each one only when `git merge-base --is-ancestor <its tip> origin/main` passes. Otherwise it holds work that didn't merge, so keep it and report it.
4. Make each new ticket the PR's browser report recommends, unless the Owner said no: `browser-review`, **Tickets from the report**.

`main` and `pr-screenshots` always stay: every picture in an old PR points at `pr-screenshots`.

## 7. Wait, pause, report

- **Out of work**, meaning step 3 found no ticket to start: send the report and keep the watcher running. The next merge or comment starts work again.
- **Stopped**, meaning the Owner said to stop, or a "then stop" goal is done or blocked: only finish the open PRs, then send the report. An agent on a ticket with no PR yet pushes its work to a branch and stops; note on the ticket what is done and what is left, and move it back to Todo. For a "then stop" goal, leave nothing running, the watcher included, and have the report say it is safe to restart the computer. Stopped lasts until the Owner types `/go` or asks for a ticket to start. A yes to a plan or a recommendation puts its tickets in Todo, and they wait there.
- **"Pause"**: running agents finish and push, nothing new starts, and you still answer comments. Pause yourself when main is broken and you can't fix it, or when three tickets in a row fail for the same reason, and notify.

The report covers PRs to test, PRs to read, what is blocked and on what, tickets that need the Owner, product gaps you checked, and anything that went wrong and is worth changing.
