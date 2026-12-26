---
name: rota-pr
description: "Use when writing a PR body in Rota Ready, including where screenshots go."
license: MIT
metadata:
  source: mattpocock/skills@5863806dd4e15c63174bee4e7515a4256792ecfa/skills/engineering/pr
  credits:
    skill: show-me
    author: Dex Horthy
    organisation: Humanlayer
    url: "https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md"
---

Use this template for writing the PR body:

```markdown
## Summary

<diagram, diff-sketch, or tree>

## Test it yourself

1. <Run `pnpm dev:seed`, sign in as `dev@seeded.com` / `seeded`>
2. <where to go and what to do>
3. <what the reviewer should see>

## Evidence

- **Before:** <screenshot/output/failing test run>
  **After:** <screenshot/output/passing test run>

## Differences left

<`None`, or bullets>

## Product gaps left

<`None`, or bullets>

## Merge Danger

**Door:** <one-way or two-way>

<optional: description>

**Blast Radius:** <one-word description>

<optional: potential ramifications of merge>
```

## Sections

Skip all preambles and keep prose brief. Use the user's domain language from `GLOSSARY.md`.

### Summary

Pick the smallest view that makes the key point clear.

- Show logic or an algorithm as pseudocode:

```text
on(save)
  if content is unchanged
    return cached result
  write new content
  return fresh result
```

- Show runtime control flow as a call tree:

```text
submitForm
  createSession
    persistPrompt
    launchAgent
  navigateToSession
```

- Show UI structure as a component tree, including state and module boundaries that matter:

```text
<SessionPage> (apps/example/src/routes/session.tsx)
  useSessionEvents()
  <SessionToolbar>
    <RunSkillButton> (packages/ui)
```

- Show file responsibility or a broad refactor as a shallow file tree:

```text
src/
├── commands/       # parses user actions
├── sessions/       # owns session state
└── transport/      # sends API requests
```

- Show component interaction, control flow, or data flow with Mermaid:

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant Daemon
    User->>UI: choose command
    UI->>Daemon: send expanded prompt
    Daemon-->>UI: stream result
```

- Use `diff` when the point is what changes and the surrounding shape already exists. Match the diff shape to the topic.

For a component change:

```diff
 <SessionPage>
   useSessionEvents()
   <SessionToolbar>
+    <RunSkillButton />
   <SessionTimeline>
+    <SkillResultCard />
```

For a file-layout change:

```diff
 src/
 ├── commands/
+│   └── show-me.ts       # expands the slash command
 ├── sessions/
-└── transport.ts
+└── transport/
+    ├── client.ts
+    └── stream.ts
```

For a call-tree or call-stack change:

```diff
 submitForm
   createSession
     persistPrompt
+    expandSkillMention
     launchAgent
-  navigateToSession
+  navigateToSession
+    subscribeToEvents
```

For a state or control-flow change:

```diff
 on(save)
-  write content
+  if content is unchanged
+    return cached result
+  write new content
+  invalidate cache
```

- Show the whole block when most of it is new, when omitted context would hide ownership or order, or when the user needs a copyable target shape:

```ts
function expandSkill(command: string): string {
  const skillName = command.slice(1);
  return `use the ${skillName} skill`;
}
```

#### Guidance

Place each visual next to the short text it supports. Keep only the calls, files, props, states, and boundaries needed to answer the user's current question or the options to resolve the current discussion point.

You may use one of these, you may use several, it is unlikely you will use all of them. Use your judgement and don't overwhelm the user.

### Mock-up

A PR that adds or changes an HTML file in `docs/mockups/` links it as a private artifact page: follow `docs/mockups/README.md`, **Links in PRs**.

### Test it yourself

Numbered steps the user follows by hand to see the change working, in the browser or the terminal. Every PR has this section: the user tests each one before merging.

- Start with the setup: `pnpm dev:seed` (or `pnpm dev:seed <issue>`) and the sign-in, `dev@seeded.com` (or `<issue>@seeded.com`) / `seeded`, plus any `.env` line to add and the restart it needs.
- Each step names one place and one action, and ends with what the user should see. Write the screen and button names as the UI shows them.
- A step that should trigger a rule, warning or error states the seeded values that make it trigger, and the sum: "Kit Morgan's Maximum Hours is 15; six evenings of 17:00 to close is 33 h, so the third and later Shifts are skipped." Work the sum from the seed before writing the step.
- A change with nothing to see in the browser gets the commands to run and the output to expect.
- A change that only touches access gets a step as someone who should be turned away, and what they see.

### Evidence

Concrete evidence that the change works. Show a before and after. A design check (`docs/mockups/README.md`, **Design check**) has its own layout here.

Screenshots are S-tier - when the environment is set up for it and the change is visual. Upload each with `pnpm pr:shot <pr> <png>...` and paste the image lines it prints: they are pinned to a commit on the permanent `pr-screenshots` branch, so they outlive the PR. Open the PR first, since the script needs its number. Screenshot only the app running on seeded dev data: the repo is public.

A PR that changes a screen the README shows retakes the README images with `pnpm screenshots` in the same PR, and says so under Evidence.

Execution-based evidence is A-tier. Test results, console output. Show the exact test that now fails and passes, using pseudocode.

Every number in the body is one you read from a command's output, a test, or the seed: a cost, a count, a timing, an hour total. Name where it came from, or leave it out.

### Gaps and differences

Under `## Differences left` (every difference from the mock-up) and `## Product gaps left` (anything a user would notice that the PR leaves undone or behaves oddly, and how it was seen), both in every PR body, write `None`, or bullets that start with their verdict:

- `- #123: <what>`, where an open ticket covers it.
- `- Leave: <what, and why it stays>`. A gap that deserves a new ticket is one of these, with that recommendation at the top of the body.

Up to the next `## `, the `gh pr ready` hook refuses every other line, tables and sub-headings included. Indent a line that carries on a bullet.

### Merge Danger

Describe whether it's a one-way or two-way door. You can walk back through two-way doors, but not one-way doors. A PR that is cheap to roll back is lower risk. Changes that involve destructive actions or hard-to-reverse decisions are one-way doors.

The blast radius is the potential impact or scope of the changes introduced by this PR. Consider all possibilities. Examples are layout shift, breakages for consumers, mobile responsiveness, etc.
