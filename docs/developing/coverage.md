# How coverage is measured

This page is for developers who doubt a coverage figure, or are changing how it is taken. It explains where the figures in the [CI report](ci-report.md#overall-coverage) come from.

Coverage is the share of the code that tests ran. It fails no build.

## The API and shared packages

Vitest, the test runner, measures the API and the shared packages. It counts every source file, including ones no test loads.

The web app's Vitest run feeds only **Changed code tested**. The web app's overall figure comes from the journey.

## The journey

The journey is the Playwright run that uses the web app in a browser. On a PR, Chromium records which code ran, and [source maps](../../apps/web/e2e/journey-coverage-report.ts), files the build writes to match its code to ours, turn that back into lines of `apps/web/src`.

- Every file in the production build counts, so one the journey never loaded counts at 0%.
- Shadcn components, the generated route tree, type files and tests aren't counted.
- The figure can miss code that did run. Extra tabs, Firefox and page loads the app starts itself, such as the redirect when a session ends, aren't recorded.

So before you write a web unit test, look for a step in `apps/web/e2e/` that already uses the file.

To record a page you open yourself, such as a private window, use `openPageIn` from [`journey-page.ts`](../../apps/web/e2e/journey-page.ts). It only records when `E2E_COVERAGE_DIR` is set, which CI does on PRs.

To browse the result file by file, download `journey-coverage` from the CI run.

## When the figure is incomplete

Coverage never fails a test. The journey stops now and then to read which code has run, and each reading is given 2 seconds. If one fails, the journey still passes, and the report gives no total instead of a low one.

CI runs the journey in two parts, called shards. If either one fails, the report says there is no journey coverage, so half a run is never shown as the whole.

## Why a line can look odd

The React Compiler rewrites the web app's code ([ADR-0004](../adr/0004-stack.md)). It adds branches the app never takes, so web branches aren't counted. It can also leave a line, such as a `return`, with no record of its own. The [report's script](../../.github/scripts/ci-report-line-coverage.mjs) then uses the record for the code around that line.
