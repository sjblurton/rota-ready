---
name: standards-review
description: Check a PR's diff against the repo's written rules. Use with the PR number before `gh pr ready`, beside `code-review`.
argument-hint: <PR number>
context: fork
agent: Explore
model: sonnet
effort: medium
disallowed-tools: Agent, Edit, Write, NotebookEdit
---

# Standards review of a PR

The argument is `$ARGUMENTS`. `<n>` below is the PR number in it, digits only: `12` for `12`, `#12` or a PR URL. With `since commit <sha>` after it, this is a later round: read `git show origin/main:.claude/skills/go/later-round.md` and follow **Running one**.

Find where this PR's diff breaks a rule the repo has written down. `code-review` hunts bugs and checks the ticket, `tests-review` reads the tests and their helpers, and CI runs lint, types and tests, so those are theirs. One pass, done by you alone. Report only: the PR, its comments and the working tree stay as they are.

Keep what you read small. Read each thing once, printed straight to you, in commands whose output stays under 25,000 characters.

## 1. Read the diff

```bash
gh pr view <n> --json baseRefName,baseRefOid,headRefOid
git fetch -q origin <baseRefName> pull/<n>/head
git diff --stat <baseRefOid>...<headRefOid> -- . ':(exclude)*.png' ':(exclude)*.webp' ':(exclude)*.gif' ':(exclude)pnpm-lock.yaml' ':(exclude)eslint-suppressions.json' ':(exclude)*.gen.ts' ':(exclude)docs/mockups' ':(exclude,glob)**/__test__/**' ':(exclude,glob)**/e2e/*' ':(exclude,glob)**/e2e/[!b]*/**' ':(exclude,glob)**/*.test.*' ':(exclude,glob)**/*.spec.*'
```

`e2e/browser-review/` stays in: it is a program, not a test. Then run the same `git diff` without `--stat`, a few paths at a time, until every file listed is read. When a command fails, report `Standards review of #<n>: not run, <the error>` and stop.

## 2. Read the rules that match

Read each file whose row matches a changed file, whole, and no other rule file (rules that are only about tests have no lines to hold here): `git show origin/main:<file>`.

| A changed file | Rule file |
| --- | --- |
| Any that isn't documentation | `AGENTS.md`, `CODING_STANDARDS.md` |
| A component (`.tsx`) in `apps/web/src` | `docs/building-ui.md` |
| A button, list, accordion, card or form field in `apps/web/src` | `docs/building-ui/parts.md` |
| A dialog, side sheet, confirmation or warning in `apps/web/src`, or anything that differs on a phone | `docs/building-ui/dialogs.md` |
| A `className`, colour or size in `apps/web/src` | `docs/building-ui/looks.md` |
| A query, mutation, route or error message in `apps/web/src` | `docs/building-ui/data.md` |
| A hook, or a component with state, effects, handlers, queries or mutations | `.claude/skills/writing-hooks/SKILL.md` |
| A migration | `docs/adr/0006-hosting-on-render-with-migrations-from-github-actions.md` |

When no row matches, there is nothing to find.

## 3. Check

Take one rule file at a time and go through it rule by rule, checking every changed file against each, its imports included. Done when no rule you read is left unchecked.

Hold the added and changed lines against every rule you read, from the diff. A line the PR left alone counts only where a rule says a changed thing must move as a whole. Open a file at the head only to confirm a finding you already have, and only the lines you need: `git show <headRefOid>:<path> | sed -n <from>,<to>p`.

A finding needs both quotes, copied exactly: the rule's sentence from its file, and the line that breaks it. Where you can't quote a sentence that the line plainly breaks, there is no finding, and a finding you would hedge ("arguably", "a weaker case") is left out. Where a rule allows an exception, check the code for it first.

## 4. Report

One entry per rule broken, listing every place. Line numbers are the file's at the head (`git show <headRefOid>:<path> | grep -nF '<the line>'`), not the diff's.

> **`<path>:<line>`** `<the offending line>`
> Rule (`<rule file>`): "<the sentence>"
> Fix: <one line>

When the PR could cause big problems or be hard to undo (saved data, who can see what, a package the live app runs on, messages to real people, or deploys) and `gh pr view <n> --json labels` shows no `merge with care`, add a line `Needs merge with care: <why>`.

With nothing to report, write `No findings.` Name the rule files you read in one line. Say what you covered in one line: `Covered <from>..<headRefOid>`, where `<from>` is `<baseRefOid>`, or `<sha>` in a later round. The last line, which the `gh pr ready` hook looks for, is exactly:

`Standards review of #<n>: finished`
