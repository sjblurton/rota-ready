# Read the CI report

This page is for developers reading CI's comment on their pull request (PR). It explains each part of the report and what to do about it.

CI, continuous integration, is the set of checks GitHub runs on a PR. The report is one comment, updated on each run. A docs-only change [gets none](ci.md#a-docs-only-change).

## Changed code tested

This tells you whether your tests kept up with your change. It counts the lines the PR added or changed, and how many of them ran in a test, such as "38 of 42 lines (90%)".

A table lists the lines no test ran. A line number links to that line under **Files changed**. Ten files show, and the rest are folded away. Nothing blocks a merge, and 100% isn't the aim.

- **Counted:** code in `apps/*/src` and `packages/*/src`.
- **Left out:** tests, `src/shadcn/`, anything that isn't code, and lines such as types and blank lines.
- **Any test counts.** A web line is tested when the unit tests or the journey ran it. The journey is the [browser test](coverage.md#the-journey) of the web app.
- **Branches**, the two paths of an `if` for example, are counted for the API and the shared packages only. One not taken shows in the figure, but not in the table.
- **CI's own scripts** in `.github/scripts/` aren't measured. The report only says how many changed.

If the journey's coverage is missing or incomplete, the report says so. Web lines that only the journey runs then show as not run.

## Slowest tests

One table has the 3 slowest API test files, and one the 3 slowest journey files.

CI fails a test file that your PR adds or changes when it takes:

- over 8 times the median file in that run, or
- over 30 seconds.

A unit or API test file that fails is marked **(fails CI)**, even one that isn't an API file or in the top 3. A slow file your PR doesn't touch only warns, as does every file on `main`. That is because the median moves with the speed of CI's machine. A file over 3 times the median warns too, and a slow journey file fails nothing.

If your file fails, split it by area, as [the testing rules](../../.claude/skills/scenario-tests/SKILL.md) say.

## Overall coverage

Coverage is the share of the code that tests ran. There is one line for each part of the code, with no comparison with `main`. It is for information only and fails no build. [How coverage is measured](coverage.md) says where each figure comes from.

If the **Web (journey)** line says incomplete, run CI again.

## Key screens

This part appears only when a picture of the app changed. It says what CI did with the new pictures, and lists them. See [Key screens](key-screens.md).
