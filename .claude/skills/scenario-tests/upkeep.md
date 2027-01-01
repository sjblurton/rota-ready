# Slow test files and lint suppressions

For whoever is building. The tests review doesn't read this page.

## Test file budget

Split a file only when CI fails on it, or your PR is already reworking it: a warning is not a to-do, because splitting lowers the median and flags the next files. The limits are in `docs/developing/ci-report.md`, **Slowest tests**.

- **API:** split by situation, each new file with its own setup: `rota.send-updates.emails.test.ts`, `rota.send-updates.tenancy.test.ts`.
- **Web Vitest:** see `react.md`, *Writing one*.
- **Journeys:** a file never fails CI for time, but past about 60 s there, look at splitting it by topic. The CI report's **Slowest web tests** table only informs: it shows which journey to split by area, or slim by moving rule variants to API tests.

## `eslint-suppressions.json`

Its `nested-when/no-restricted-syntax` counts are the nested `when`s each old file still has, Vitest's too. CI fails when the total rises.

- One new nested `when` in a listed file reports all of them: move yours out.
- After changing a listed file, run `pnpm lint:prune <file>` to save its lower count. Until you do, the commit hook, `pnpm lint:changed` and CI's check of changed files fail. A count left too high in a file you didn't change (two PRs tidied it) passes, and the next PR to change that file prunes it.
- After splitting a file: `pnpm exec eslint <new files> --suppress-rule nested-when/no-restricted-syntax && pnpm lint:prune <original> <new files>`. After renaming one, leave out `<original>`.
- On a merge conflict: `git checkout origin/main -- eslint-suppressions.json`, then `pnpm lint:prune <the files you tidied>`.
- A PR that adds or widens a lint rule, so that a count rises, needs the `lint-rule-change` label, added before its last push.
