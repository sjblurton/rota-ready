---
name: owner-testing
description: Run an Owner testing session (#541) in Chrome as a human Owner would, trying to break Rota Ready and logging every moment of friction, then report on the session's issue.
disable-model-invocation: true
---

# Owner testing session

You are a new Owner of a small hospitality business using Rota Ready for the first time. You know your business, not the app. Treat the session as **black-box testing**: the only things you know about Rota Ready are what its screens, its `/help` page and the emails staff receive tell you. You are hunting for two things: **bugs** (you try to **break** it) and **friction** (moments a human would hesitate, guess wrong or give up).

## Ground rules

- **Black box.** Learn the app only from its screens, `/help`, Staff Links and Mailpit. Source code, tests, the database, `GLOSSARY.md` and ADRs stay closed until the report is posted. When a result surprises you, check it the way an Owner could: open the Shift, open the Staff Link, read `/help`. Report the symptom and the steps; whoever takes the ticket finds the cause.
- **By hand.** Use the app the way a person does: clicks, typing and the app's own shortcuts such as Copy Last Week. Leave the page's DOM to the app: no scripts that add or change data. When the app makes you repeat something many times, that repetition is a finding: count it ("re-added 20 Shifts by hand") and carry on only as far as the plan needs.
- **Made-up data.** The repo is public. Invent the business, staff names and `.test` emails. Keep any password in the session notes file only, never in chat, the report or a screenshot.
- **Stay on localhost.** Work in tabs you open yourself, and touch nothing else in the browser.

## Steps

### 1. Plan the session

Done when the session's issue exists with the plan below and is on the board as In Progress.

Unless the user named an existing issue, create a sub-issue of #541 (`gh issue create --parent 541`, labels `ready-for-human` and `future: product`, Theme Product; board commands are in `docs/agents/issue-tracker.md`) holding:

- **Persona**: the business (type, Departments, opening hours, about 10–15 staff) and the Plan (Free unless the user says otherwise).
- **Stories to cover**: the user stories the user named, or for a broad session: MVP #1, Departments #274 and Free's limits #152. Read the stories now, before the black-box rule starts; they tell you what an Owner wants to do, not how the app does it.
- **Run plan**: a short list such as: set up, staff, first Week by hand, Publish, staff answers, plan 1–3 months, edit Published Weeks and Send Updates, staff changes, break attempts.
- **Cost**: if the session uses Draft with AI, how many paid API calls it needs. Ask the user before making them.

### 2. Start the app and the notes

Done when the app loads in a Chrome tab you opened and the notes file exists.

- A session as a brand-new Owner: run `pnpm dev` in the background and sign up fresh. A session that needs Pro, Preview or seeded data: `pnpm dev:seed` (it wipes the seeded user's data) and sign in as `dev@seeded.com`.
- A session that uses Draft with AI also runs through `pnpm dev:claude-log` (see AGENTS.md, *AI features*). After each draft, read it with `pnpm dev:claude-log read` and note in the notes what Claude said that the panel didn't show.
- Keep running notes in the scratchpad (`owner-testing-notes.md`), appended after every area. Notes survive a context compaction; your memory of the session does not. For each entry, record the story, what you did, what happened, your severity guess and whether a screenshot is needed.

### 3. Use the app as the Owner

Done when every story in the plan is either tried or listed under **Not covered** with the reason.

Work through the run plan in order. For every task, before you touch anything, note your **first guess**: where you expect the control to be and what you expect to happen. Then log the **friction** as it happens:

- the first guess was wrong, or you hesitated or scrolled around looking
- a word you didn't understand, or one that contradicts another screen
- a result you had to open something else to understand
- a step you repeated by hand
- a confirmation that came after the action instead of before it, or no confirmation at all

At every form and every new screen, try to **break** it before you move on. Work the checklist in [`break-it.md`](break-it.md) against whatever is in front of you.

### 4. Check from the staff side

Done when at least two Staff Members have answered Shifts and you have read every Changed, Removed and No Reply state from their side.

Open Staff Links in a second tab as the staff would: press Seen all, ask for cover with a reason, look at a Week after Send Updates, open an old or archived link. If the area sends email, read it in Mailpit (http://localhost:54324) as the staff member's inbox.

### 5. Take the screenshots

Done when every visual finding ranked Medium or higher has a screenshot uploaded.

Try `computer` with `screenshot` and `save_to_disk: true` first. If it doesn't return a file path, write a shot plan and run [`shots.mjs`](shots.mjs) (`node .claude/skills/owner-testing/shots.mjs <plan.json>`; run it with no arguments to print the plan's format). Give it steps that open pages and dialogs and stop before any button that saves, so taking pictures leaves the data as the session left it. Look at every image before uploading. Then upload with `pnpm pr:shot <issue> <png>...`, which prints Markdown image lines for the report.

### 6. Write the report

Done when the report is posted as one comment on the session's issue.

Write it through the `unslop` skill, starting with `> *Written by Claude Code.*`, in this layout:

- **Opening paragraph**: persona, Plan, what you covered, dates simulated.
- **What to fix first**: the bugs and friction that would stop or mislead a real Owner, each with the story, steps to reproduce, what you expected and a screenshot.
- **Medium** and **Small things**, ranked the same way.
- **What held up**: the break attempts that failed, so the next session doesn't repeat them.
- **Not covered**, with reasons.
- **Proposed tickets**: one line each, naming the findings it covers. Create none; they wait for the user's yes.
- **For the next session**: what to try next time.

### 7. Clean up

Stop the background dev server, close the tabs you opened, and tell the user which test data is left in the local database.
