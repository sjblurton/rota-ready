# Testing and CI

How the test databases, the journey's ports, CI and the key screens work. The [README](../README.md) has the commands and the [test seams](../README.md#test-seams).

## Test databases

**API integration tests** run their files in parallel. Each run does the following:

- It waits for a server-wide advisory lock, then migrates a template database once. The lock is there because the security baseline migration changes roles that every database on the server shares. The journey's run database and the migration tests take the same lock, through `apps/api/__test__/fresh-database.ts`.
- It clones one database per Vitest worker from the template. The databases are named after the run, so two checkouts can test at the same time.
- It truncates every table before each test.
- It drops the databases when the run ends.

The tests check tokens against a key pair generated in the test, through the same verifier production uses.

**The journey** creates a database named after the run when it starts its own API, which is the default for `e2e`, `e2e:isolated`, `screens` and `screenshots`, and what CI does. Only `e2e:dev-servers` skips it and runs against the dev servers and the dev database. The name is `rota_ready_e2e_run_<start seconds>_<random hex>`. The journey applies this checkout's migrations to it and drops it when the run ends, so the journey's Venues, Staff Members and Roles never land in the dev database. A run that is killed leaves its database behind. The next run drops any run database that is older than an hour and has no connections. Supabase Auth still keeps its users in the stack's own database. The API never reads that database. It only checks tokens against Auth's public keys.

The run database has `synchronous_commit = off`, so a commit doesn't wait for the disk. On a CI runner, writes once took 8 to 9 seconds while reads stayed fast. The API's 10 connections filled with waiting writes, and a read gave up after 2 seconds with a 500. The database is thrown away after the run, so nothing is lost by not waiting.

## Ports

| What | `pnpm dev` | `e2e:dev-servers` | `e2e`, `e2e:isolated`, `screens`, `screenshots` |
| --- | --- | --- | --- |
| Web app | `5173` | `5173` | A free port from the OS |
| API | `3000` | `3000` | A free port from the OS |
| Anthropic stub | Not started | `3001` | A free port from the OS |
| gov.uk Bank Holidays stub | Not started | `3002` | A free port from the OS |
| Mailpit inbox | `54324` | `54324` | `54324` |

**CI moves Supabase's ports.** A runner picks the local port of each outgoing connection from 32768 to 60999, and GitHub's own runner processes keep some of those connections open. Twice they held 54324 and once 54322 before the job could reserve it, so `supabase start` couldn't bind it. `.github/actions/install-and-start-supabase` therefore moves the published ports below that range: the API to `24321`, Postgres to `24322`, the Mailpit inbox to `24324` and its SMTP port to `24325`. It sets the CLI's `SUPABASE_*_PORT` variables for the whole job, so `supabase/config.toml` and every port on your machine stay as they are. A new published port needs the same override.

## CI

**Journey shards.** CI splits the journey into shards (`--shard=<i>/<n>`, with the count in `ci.yml`'s `e2e` matrix). Each shard is a job with its own Supabase stack, and each writes a Playwright blob report. On a PR, the `e2e-report` job merges the reports into one `journey-report.json` for the CI report's slow journey files and one `journey-screenshots` artifact. When a shard fails, the job uploads one merged HTML report. The required check fails if any shard fails.

**Repeated journey files.** A flaky journey test passes on a retry, so the shards alone let it through. On a PR, the `e2e-repeat` job runs every `*.e2e.ts` file the PR adds or changes several times with `--retries=0`, so one failure in any repeat fails the PR and names the test. The list comes from `.github/scripts/repeated-journey-files.mjs`, which reads the PR's changed files through `changedFilesSince`.

- **Repeats and the cap.** The job works from a budget of 40 file runs: each file repeats `min(10, 40 ÷ files)` times. So 4 files repeat 10 times, 8 files 5 times, 20 files 2 times. With more than 20 files, 2 repeats each would pass the budget, so nothing is repeated and the job prints a warning saying so. The job also stops at `timeout-minutes: 40`. Measured on a quiet 8-thread machine: `sign-up-and-venue`, `staff-link-confirm-all` and `phone-dialogs/back-button` together, 10 repeats at 4 workers, took about 10 minutes; `operator` alone, 10 repeats, took 2.5 minutes. `rota-building.e2e.ts` alone takes about 112 s a run.
- **Files that share global state** (`FILES_RUN_ON_THEIR_OWN` in the script, now `operator.e2e.ts`: its Operator account and the Errors list are global) run in a second Playwright run with `--workers=1`, so their repeats never overlap. A new file must go on that list when it reads or writes something every Venue can see, or uses a fixed email or name. Use `randomUUID()` for emails and names otherwise.
- **No journey file changed.** The job finds an empty list and skips the install, the build and the tests. It runs beside the shards, so it adds no time to any PR.
- **Helpers.** A change to a helper such as `journey-page.ts` or `seed.ts` repeats nothing: run the files that use it with `--repeat-each` yourself.
- **Locally:** `pnpm in-turn pnpm --filter @rota-ready/web e2e <file> --repeat-each=10 --retries=0`.

**Production builds.** Each shard runs the journey against the production builds, not the dev servers. It runs `pnpm build` with the shard's local Supabase settings, then sets `E2E_BUILDS=true`. Playwright then starts the API from `apps/api/dist/server.mjs` (`pnpm --filter @rota-ready/api start`) and serves `apps/web/dist` with `vite preview`, which proxies `/api` as the dev server does. The CI build sets `VITE_PSEUDO_LOCALE=true` so that the pseudo-locale steps still run. Production builds leave it unset, so the pseudo-locale stays out of the production bundle.

**API errors.** The journey's API runs with `LOG_LEVEL=error` and its output goes to the job log, on lines that start `[WebServer] {"level":50`. An unexpected 500 is there with its error and stack, so search for those when a page showed "Something went wrong". Some tests make the API fail on purpose, so a few such lines are normal.

**CI report.** CI posts a "CI report" comment on each PR. It is kept short, and **The CI report** below says what each part shows and how to read it.

**Docs-only changes.** A change is docs only when each changed file passes one of two tests. Either the file is a `*.md`, or the file is under `docs/` or `.claude/` and ESLint doesn't lint it. A docs-only change still runs the `Formatting` job, because `.claude/settings.json` and other non-Markdown files there are formatted. On a pull request, that job also runs `pnpm check:docs`, which checks Markdown links and word limits. It skips lint, typecheck, build, the tests, the journey and the deploy. The required `Lint, typecheck, test, build, e2e` check still runs and passes in seconds, because `.github/scripts/ci-gate.sh` counts a skipped job as passing only when `.github/scripts/docs-only.sh` found the change was docs only. On `main`, the docs-only check compares with the commit that production last deployed, so a docs-only push after a failed or skipped deploy still deploys the code changes that production doesn't have yet.

**Deploy gate.** On `main`, the `Production deploy ran` job fails the run when code changed but the deploy didn't succeed (`.github/scripts/deploy-gate.sh`). So a run never passes when code changed and the deploy was skipped. The deploy job checks `needs.checks.result` itself, because GitHub's default `success()` is false whenever any job further up its chain was skipped, such as the PR-only `Key screens` job.

## The CI report

The comment has these parts, in this order. A part with nothing in it is left out, so a typical PR's report fits on a phone screen or two. Every table shows file names only, with just enough folder added to tell two rows apart.

- **Changed code tested** answers "did the tests keep up with this change?". It counts the lines this PR added or changed, read from the merge commit the tests ran on (`git diff --unified=0 <merge>^1 <merge>`), so they match the coverage's line numbers in `apps/*/src` and `packages/*/src`, and says how many of them ran in a test, such as "38 of 42 lines (90%)". A table lists each file with changed lines no test ran, with the line numbers. Each number links to that line in the PR's **Files changed** tab (the link is `#diff-<SHA-256 of the path>R<line>`, with the line mapped back to the PR branch's own numbering; a run of neighbouring lines links its first line, and a line that can't be mapped has no link). Ten files show; the rest fold into a block. When every changed line ran, it says "All 42 changed lines ran in tests." 100% is not the aim and nothing blocks a merge.
- **Slowest API tests** and **Slowest web tests** are two separate tables of the 3 slowest files. The API table covers the API's own test files (`apps/api`). The web app's unit tests and the packages' tests don't count toward the top 3, but one that fails the check below is named too. The web table covers the Playwright journey files. A Vitest file that fails CI's slow-file check is named even when it isn't in the top 3, marked "(fails CI)". A test file fails when it takes over 8× the median file time of the run, or over 30 s, and a pull request adds or changes it. The same file untouched by the pull request only warns, and on `main` every file only warns, because the median moves with the runner and an unchanged file can tip over. A file over 3× the median only warns, and a slow journey file only warns, so neither is listed unless it is in the top 3. Split a file by area (`.claude/skills/scenario-tests/SKILL.md`) when it fails.
- **Overall coverage** has one line per package, with no comparison with `main`.
- **Key screens** appears only when a key screen changed: a line saying what CI did with it, and a table of the changed screens.
- The last line links **How to read it**, the CI run and the commit.

What counts in **Changed code tested**:

- **Counted**: changed lines of code files in `apps/*/src` and `packages/*/src`. **Left out**: tests (`*.test.*`, `__test__/`), `e2e/`, migrations, docs, Markdown, JSON, config and `src/shadcn/`. A line the coverage tools don't treat as code (a type, an import of a type, a blank line) isn't counted either, nor is a file that no coverage run measured.
- **Any test counts.** A line is tested when any test ran it: API tests, Shared and ESLint config tests, web unit tests or the Playwright journey. For web files the lines from the unit tests and the journey are merged, so a line only the journey ran counts as tested.
- **Web is lines only.** The journey's coverage counts the React Compiler's cache checks (ADR-0004) as branches that the app never takes, so web branches would show untested code that isn't. API and Shared files use lines and branches: the figure ends with "N branches on changed lines not run" when a branch starting on a changed line had a path no test took. Only lines are listed in the table, so a file whose lines all ran but one branch didn't shows in the figure and not in the table.
- **Lines the compiler moved.** The journey's statements come from the built code, which the React Compiler (ADR-0004) rewrites, so a source line such as a `return` or a hook call can start no statement the journey maps (#828). The web unit run lists that line at 0, and it would show as not run although the journey ran the code around it. When no journey entry for the file has a statement starting on a line that the unit run lists, the line takes the count of the smallest journey statement, function or branch arm that spans it, so a line inside an arm or function the journey never ran still shows as not run. A line some journey entry starts a statement on keeps that entry's count.
- If the journey's coverage is missing or incomplete, the report says so: web lines only the journey runs show as not run.
- **Changed CI scripts** (`.github/scripts/`) show as one line, "Changed but not measured: N CI script files", until they have coverage (#814).

The per-line data comes from the `coverage-final.json` that each Vitest run writes (the `coverage` artifact) and the `coverage-final.json` that `e2e-report` writes beside the journey's summary (the `journey-coverage` artifact). The `report` job needs the `test` and `e2e-report` jobs already, so nothing new waits on the deploy path.

How the overall figures are measured:

- The API and the packages are measured by their Vitest runs, which count every source file, including ones no test loads. The web app's Vitest run writes its own coverage for **Changed code tested** only.
- The web line is measured by the Playwright journey (Chromium's V8 coverage, mapped back to `apps/web/src` through source maps), lines only. It counts every web source file in the production build, so a file the journey never loaded counts at 0%. A web file that no built chunk includes isn't counted.
- When some coverage calls failed on the run, the web line says it is incomplete and gives no total, with up to 3 of the reasons in a folded block. Run the CI again.
- Coverage is for information only and fails no build.

## Journey coverage

The journey is the web app's main test, so the CI report's **Overall coverage** part has a **Web (journey)** line, and API and the packages keep their Vitest rows. The web app's Vitest run only feeds **Changed code tested**.

How it is measured, on PRs:

- `openJourneyPage` and `openPageIn` (`e2e/journey-page.ts`) start V8's precise coverage on their page when `E2E_COVERAGE_DIR` is set, and take it before that page's `goto`, `reload` and `close`, and before its context closes, because Chromium drops a document's counts when a full navigation replaces it. Each take is the change since the last one, and the coverage is never stopped and restarted: a restart loses the block ranges of every function that already ran, which counts its unrun branches as run. The scripts' sources come from `apps/web/dist/assets`, so they aren't copied out of the browser on every take. Use `openPageIn(context)` for a page in a context the test opened itself, such as a Staff Link in a private window. Without the variable, local runs and `main` do nothing extra. The journey's coverage doesn't see extra tabs, Firefox, or a full navigation the app starts itself (such as the redirect that ends a session), so a file or line can show no run although a step ran it.
- A coverage take is limited to 2 s. When one fails or times out, the page stops recording, or a source map can't be read from `apps/web/dist/assets`, the failure is written down and the journey still passes: coverage never fails a test. The report then says the figure is incomplete and gives no total, so a slow runner can't lower the number without saying so.
- Each shard writes its raw coverage and uploads it as `journey-coverage-raw-<n>`. `e2e-report` merges the shards with `monocart-coverage-reports` (`e2e/journey-coverage-report.ts`), which maps the production bundle back to `apps/web/src` through the source maps the build already writes (`build.sourcemap` in `vite.config.ts`). It uploads the result as the `journey-coverage` artifact, with an HTML report for browsing.
- A shard writes its `shard.txt` marker only when its journey step succeeded, so a run cut short doesn't count as whole. If one shard's coverage is missing, the merge step (`.github/scripts/journey-coverage-shards.sh`) refuses to merge, so a single shard is never shown as the whole journey. TanStack's route splitting makes sources like `login.tsxtsr-split=component`; the merge folds them into the real file.
- Every coverage step is `continue-on-error`, and the report reads the result with `.github/scripts/journey-coverage.mjs`. A missing or broken file makes the **Web (journey)** row say "no journey coverage on this run" and fails nothing, a Dependabot PR included.

How to read it:

- **Lines and branches** count every web source file in the production build: a file the journey never loaded counts at 0%. Every file is measured on the same production build: each shard adds every built chunk with nothing run (`e2e/journey-coverage-report.ts`), so a file's total is the same whether or not the journey loaded it. A new journey step that loads a page raises the covered count and never changes the total. Shadcn components, `routeTree.gen.ts`, `*.d.ts`, tests and files that only hold types aren't counted. The API and the packages count every source file through Vitest, as before.
- Before writing a web unit test, check the journey's own tests (`apps/web/e2e/`) for a step that already shows the file, because the journey's coverage can miss a step that does run it.
- The figures are for information only and fail no build. Check them before adding a web unit test (`.claude/skills/scenario-tests/SKILL.md`).

## Key screens

`apps/web/e2e/key-screens.screens.ts` takes about 20 curated screens at desktop width, plus the Staff Link page at phone width. It compares each with its PNG in `apps/web/e2e/__screens__/`, named after the screen.

Nothing on the screens depends on the day they run:

- The run seeds the dev seed's busy Venue as of a fixed instant (`FIXED_NOW` in `playwright.screens.config.ts`).
- The browser's clock is fixed at that instant.
- The API runs on a clock fixed at that instant too (`pnpm --filter @rota-ready/api start:fixed-clock`).
- The Staff Link field is masked, and the new Owner's random sign-up email is swapped for a fixed one before its screen is taken.

The PNGs are CI's. Chromium draws text a little differently on each machine, so CI takes them on GitHub's Ubuntu runner.

On every PR from this repo but Dependabot's (below), CI's **Key screens** job runs with `--update-snapshots=changed`, which rewrites only the PNGs that differ beyond a small threshold. When any PNG changed, the job commits it to the PR branch as `github-actions[bot]` ("test(screens): update the key screens CI took"). **Files changed** then shows each changed screen with GitHub's image diff (2-up, swipe and onion skin), and the CI report comment lists the screens the PR changes. That commit's own run takes the screens again, finds nothing changed and commits nothing. The job never commits to `main` or to a fork's branch.

The job fails without pushing when the screens changed again on CI's own commit, because that means a screen isn't deterministic, and pushing would start a loop. It also fails when the token is set but the push is refused, such as after the token expires.

CI pushes with a fine-grained personal access token in the `SCREENS_PUSH_TOKEN` Actions secret, scoped to this repository with Contents read and write. A push with the built-in `GITHUB_TOKEN` starts no new run, so the PR's head commit would have no checks. Until the secret exists, the job still passes. It lists the changed screens in the CI report, uploads them as the `changed-screens` artifact, and warns that it didn't push.

### Dependency updates

On a PR Dependabot opened, a changed picture fails the **Key screens** job and nothing is committed. This covers the key screens, the help screenshots and the component pictures. The job's error and the CI report comment name the pictures and link the `changed-screens` download, which holds the new ones. The old ones are in `apps/web/e2e/__screens__/` on `main`.

- **A screen is broken:** don't merge. Fix it with a commit on the Dependabot branch, or close the PR.
- **The new pictures are right:** add the `accept-screens` label to the PR. The **Accept new pictures** workflow (`.github/workflows/accept-screens.yml`) takes the pictures again, commits them to the branch and removes the label. The push starts a new CI run, which passes, and **Files changed** shows each picture before and after.

No force push is needed. Re-running the failed job doesn't accept anything. CI reads who opened the PR and what a run may use when the run starts, so a re-run gets no more than the first run did. That is why accepting is a label: adding it is a new event, started by a person, so it gets the Actions secrets a Dependabot run doesn't. A label already on the PR does nothing on a later push.

When **Accept new pictures** fails with *Nothing to accept*, the pictures it took match the committed ones, so **Key screens** most likely failed on a one-off difference in drawing. Re-run the failed **Key screens** job.

The commit CI makes says `[dependabot skip]`, so Dependabot may still rebase the branch over it. A rebase drops the pictures, the check goes red again, and you look at the new ones.

The updated npm packages run in one job, which has no secrets. A second job, which installs nothing, commits the PNGs it took.

**The label is refused on a PR that changes anything under `.github/`**, such as a GitHub Actions update, because the committing job would run the updated actions beside the token. A first job, which uses no action, checks the PR's file list with the base branch's `.github/scripts/allow-accepting.sh`. On such a PR, commit the pictures yourself with the commands in [Handle dependency updates](developing/dependency-updates.md#when-the-pictures-change).

A Dependabot branch from before this check still fails on a changed picture, and the error asks you to comment `@dependabot rebase`.

## Component pictures

Each file in `apps/web/src/shadcn/components/ui/` has a picture of its own in `apps/web/e2e/__screens__/components/<name>.png`, so a change to a shadcn component shows in the PR as a before and after, as the key screens do. They come from `apps/web/e2e/components.screens.ts`, which runs in the same **Key screens** job and config, and CI commits changed ones to the PR branch in the same `test(screens)` commit (not on a Dependabot PR: see **Dependency updates**).

- **The page.** `apps/web/e2e/component-pictures/index.html` is a second page of the Vite dev server, outside `src/`. `vite build` builds only the root `index.html`, so neither the page nor its samples reach the production build (Tailwind does scan the folder, so a class only the samples use would add a rule to the production CSS: use a Tailwind class the app already uses, or an inline `style`), and the web app's routes, `t()` and `en.json` never see it. Its sample text is plain English for that reason: the i18n lint rule covers `apps/web/src` only.
- **The samples.** `component-pictures/samples/<name>.tsx` shows one shadcn component with the variants, sizes and states we use, such as a disabled button or a field with an error. A sample may use other shadcn components, so a change to `button.tsx` also changes the pictures of the dialogs and calendar that contain a button, and no others. The samples are on one page, at a fixed width and device scale, so the page loads once and each picture is that sample's element.
- **Open components.** A dialog, alert dialog, popover, tooltip or toast is shown open: each has its own page load (`?only=<name>`), the test opens it, and the picture is the whole 800 by 450 page. Add a new component of this kind to `openedComponents` in `components.screens.ts`.
- **What counts as a change.** The page is 800 px wide, so the pictures show the computer styles. Colours are compared more strictly than on the key screens (`threshold` 0.02, not 0.2), so a small change of grey shows too.
- **A new component.** `apps/web/__test__/component-pictures.test.ts` lists `src/shadcn/components/ui/` and fails in the **Unit and API tests** job, on `main` as well as on PRs, naming the file, for any component without a `samples/<name>.tsx`: `src/shadcn/components/ui/<name>.tsx has no picture: add e2e/component-pictures/samples/<name>.tsx`. `components.screens.ts` doesn't check it again. Its picture doesn't exist until CI's first run writes it, like any new screen.
- **Locally.** `pnpm --filter @rota-ready/web screens --ignore-snapshots components` runs the steps without comparing. Don't commit pictures from your machine: its fonts differ from CI's.

## Help screens

Each help page's screenshots come from `apps/web/e2e/help/<task>.screens.ts`, which runs in the same **Key screens** job and config as `key-screens.screens.ts`, at the same fixed instant on the dev seed's busy Venue. For each step the suite opens the screen, calls `expectHelpScreenshot` from `e2e/help-screen.ts`, and that draws a ring and the step's number around the element, then compares a close-up of it with padding against `e2e/__screens__/help/<task>/<task>-step-<n>.png`. The suite also calls `expectHelpOverview` once, which rings each step's element on a full-page screenshot of the screen, saved as `<task>-overview.png` and shown above the steps. A step whose element only shows after an earlier step, such as one inside a dialog, has no ring there. The rings are drawn by the test and removed afterwards, so it is never part of the app. The page shows the PNGs through a Vite glob, so a screenshot CI commits is the one users see after the next deploy.

CI commits changed help screenshots to the PR exactly as it does key screens: one `test(screens): update the key screens CI took` commit, one job, one `__screens__` folder. A PNG that doesn't exist yet is written by the first CI run. Take a first copy locally with `pnpm --filter @rota-ready/web screens --update-snapshots=changed help/` so the page has pictures before CI runs; CI replaces it when Chromium on its runner draws it differently.
