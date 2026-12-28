---
name: standards-review
description: Check a PR's diff against the repo's written rules. Use with the PR number before `gh pr ready`, beside `code-review`.
argument-hint: <PR number>
context: fork
model: sonnet
effort: medium
disallowed-tools: Agent, Edit, Write, NotebookEdit
---

# Standards review of PR #$ARGUMENTS

Find where this PR's diff breaks a rule the repo has written down. `code-review` hunts bugs and checks the ticket, and CI runs lint, types and tests, so both are theirs. One pass, done by you alone. Report only: the PR, its comments and the working tree stay as they are.

## 1. Read the diff

```bash
gh pr view $ARGUMENTS --json headRefOid,files
gh pr diff $ARGUMENTS
```

When either fails, report `Standards review of #$ARGUMENTS: not run, <the error>` and stop.

## 2. Read the rules that match

`git fetch -q`, then read each file whose row matches a changed file, and no other rule file: `git show origin/main:<file>`.

| A changed file | Rule file |
| --- | --- |
| Any that isn't documentation | `CODING_STANDARDS.md` |
| A test, or a helper only tests use | `.claude/skills/scenario-tests/SKILL.md` |
| … in `apps/api` | `.claude/skills/scenario-tests/api.md` |
| … in `apps/web/e2e` | `.claude/skills/scenario-tests/playwright.md` |
| … a Vitest test in `apps/web` | `.claude/skills/scenario-tests/react.md` |
| … an existing test file, restructured | `.claude/skills/scenario-tests/refactoring.md` |
| A component (`.tsx`) in `apps/web/src` | `docs/building-ui.md` |
| A hook, or a component with state, effects, handlers, queries or mutations | `.claude/skills/writing-hooks/SKILL.md` |
| A migration | `docs/adr/0006-hosting-on-render-with-migrations-from-github-actions.md` |

The rules in `AGENTS.md` count too. When no row matches, there is nothing to find.

## 3. Check

Hold the added and changed lines against every rule you read. A line the PR left alone counts only where a rule says a changed thing must move as a whole, such as an old journey test. To see around a hunk, read the file at the PR's head: `git fetch -q origin pull/$ARGUMENTS/head`, then `git show <headRefOid>:<path>`.

A finding needs both quotes, copied exactly: the rule's sentence from its file, and the line that breaks it. Where you can't quote a sentence that the line plainly breaks, there is no finding, and a finding you would hedge ("arguably", "a weaker case") is left out. Where a rule allows an exception, check the code for it first.

## 4. Report

One entry per rule broken, listing every place. Line numbers are the file's at the head (`git show <headRefOid>:<path> | grep -n`), not the diff's.

> **`<path>:<line>`** `<the offending line>`
> Rule (`<rule file>`): "<the sentence>"
> Fix: <one line>

With nothing to report, write `No findings.` Name the rule files you read in one line. The last line, which the `gh pr ready` hook looks for, is exactly:

`Standards review of #$ARGUMENTS: finished`
