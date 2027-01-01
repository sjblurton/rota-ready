---
name: tests-review
description: Check a PR's changed tests against the test rules, and whether each would fail if its feature broke. Use with the PR number before `gh pr ready`, beside `code-review`.
argument-hint: <PR number>
context: fork
agent: Explore
model: sonnet
effort: medium
disallowed-tools: Agent, Edit, Write, NotebookEdit
---

# Tests review of a PR

The argument is `$ARGUMENTS`. `<n>` below is the PR number in it, digits only: `12` for `12`, `#12` or a PR URL. With `since commit <sha>` after it, this is a later round: read `git show origin/main:.claude/skills/go/later-round.md` and follow **Running one**.

Read this PR's tests two ways: where they break a test rule the repo has written down, and which changes to the code they would miss. `code-review` hunts bugs, `standards-review` reads the code that isn't a test, and CI runs the tests, so those are theirs. One pass, done by you alone, by reading: run no tests. Report only: the PR, its comments and the working tree stay as they are.

Keep what you read small. Read each thing once, printed straight to you, in commands whose output stays under 25,000 characters.

## 1. Read the tests in the diff

A test here is any file under `__test__/` or `e2e/`, or named `*.test.*` or `*.spec.*`, helpers included.

```bash
gh pr view <n> --json baseRefName,baseRefOid,headRefOid
git fetch -q origin <baseRefName> pull/<n>/head
git diff --stat <baseRefOid>...<headRefOid> -- ':(glob)**/__test__/**' ':(glob)**/e2e/**' ':(glob)**/*.test.*' ':(glob)**/*.spec.*' ':(exclude)*.png'
```

Then run the same `git diff` without `--stat`, a few paths at a time, until every file listed is read. When a command fails, report `Tests review of #<n>: not run, <the error>` and stop.

## 2. Read the rules that match

Read each file whose row matches a changed test, and no other rule file.

| A changed file | Rule file |
| --- | --- |
| Any test or test helper | `.claude/skills/scenario-tests/SKILL.md`, `CODING_STANDARDS.md` |
| … in `apps/api` | `.claude/skills/scenario-tests/api.md` |
| … in `apps/web/e2e` | `.claude/skills/scenario-tests/playwright.md` |
| … a Vitest test in `apps/web` | `.claude/skills/scenario-tests/react.md` |
| … an existing test file, restructured | `.claude/skills/scenario-tests/refactoring.md` |

Read each file whole: `git show origin/main:<file>`.

When no test changed, there is nothing to find.

## 3. Check the rules

Take one rule file at a time and go through it rule by rule, checking every changed test and helper against each. Done when no rule you read is left unchecked.

Hold the added and changed lines against every rule, from the diff. A line the PR left alone counts only where a rule says a changed thing must move as a whole, such as an old journey test.

A finding needs both quotes, copied exactly: the rule's sentence from its file, and the line that breaks it. Where you can't quote a sentence that the line plainly breaks, there is no finding, and a finding you would hedge ("arguably", "a weaker case") is left out. Where a rule allows an exception, check the code for it first.

## 4. Judge each test: one thing or several

Step 3 reads rule by rule and lets doubles through, so go again test by test. The report opens with this list: a line for every added or changed `it` and `test`, and every journey `describe` the PR adds, renames or adds a test to, in file order, written from its whole body at the head.

`<file>:<line>` does: <each press, pick, fill or request> | checks: <each fact> | **one** or **several**

A fact is something the app could get wrong while getting the rest right: something closing, where focus goes, each thing shown. The rows a panel always has are one fact. One assertion on a text can hold several, such as two sentences or two values. Two facts are **several**, whatever the name says, unless they only mean something together, as two buttons sharing one row do. Filling a form and sending it is one action; a change followed by any other button is **several**. Resizing or waiting is no action.

Judge by `playwright.md`, *Scenarios*, for a journey test, `SKILL.md`, *Rules for every test*, for any other, and the rule on a second task for a `describe`. A step 2 rule file that allows several checks in one test wins. Every **several** is a finding, however small: its line ends with the name of every test it should become.

## 5. Ask whether each test would fail

The rule: "Each test fails when the behaviour it names breaks."

For each added or changed test, read its setup and assertions, then the code it covers at the head: `git show <headRefOid>:<path>`. A test's `describe` and `it` names are its promise. Find a change to the code that breaks that promise and leaves the test green, such as a removed condition, a wrong value or a dropped call.

A finding names that change exactly, by file, line and what it becomes, and says why every assertion still passes. Trace it through the code before you report it: a change that another line of the test would catch, or that leaves the named behaviour working, is no finding.

## 6. Report

Start with `Judged <number> tests for one thing or several.`, counting the `it` and `test` lines, then the whole list from step 4.

One entry per rule broken, listing every place. Line numbers are the file's at the head (`git show <headRefOid>:<path> | grep -nF '<the line>'`), not the diff's.

> **`<path>:<line>`** `<the offending line>`
> Rule (`<rule file>`): "<the sentence>"
> Fix: <one line>

Then one entry per test that would miss a break:

> **`<path>:<line>`** `<the test's line>`
> Rule (`tests-review`): "Each test fails when the behaviour it names breaks."
> Missed: `<code file>:<line>` could become `<the change>` and this stays green, because <why>.
> Fix: <one line>

When the PR could cause big problems or be hard to undo (saved data, who can see what, a package the live app runs on, messages to real people, or deploys) and `gh pr view <n> --json labels` shows no `merge with care`, add a line `Needs merge with care: <why>`.

With nothing to report, write `No findings.` Name the rule files you read in one line. Say what you covered in one line: `Covered <from>..<headRefOid>`, where `<from>` is `<baseRefOid>`, or `<sha>` in a later round. The last line, which the `gh pr ready` hook looks for, is exactly:

`Tests review of #<n>: finished`
