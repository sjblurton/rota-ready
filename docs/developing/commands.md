# Commands

This page is for developers looking for a command. It lists the commands you're likely to need, run from the top folder of the repo, and links to the page that explains each job.

## Run the app and its database

[Run it yourself](run-it-yourself.md) covers the first start.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Starts the web app and the API, the server behind it, without changing data |
| `pnpm dev:seed [<issue>]` | [Rebuilds the made-up pub](reseed-the-venue.md), then starts the app |
| `pnpm db:start`, `pnpm db:stop` | Starts or stops local Supabase, the database and sign-in service. Its Studio, at http://127.0.0.1:54323, shows the tables |
| `pnpm db:seed [<issue>]` | Rebuilds the made-up pub without starting the app |
| `pnpm db:migrate`, `pnpm db:reset` | Applies migrations, the files that change the tables, or [wipes the database first](change-the-database.md#good-to-know) |
| `pnpm --filter @rota-ready/api db:migration --name <name>` | [Creates a migration](change-the-database.md#make-the-migration) |
| `pnpm build` | Builds the web app and the API as for a deploy |
| `pnpm --filter @rota-ready/api start` | Runs the built API |

## Check your code

CI, the checks GitHub runs on a pull request (PR), runs [most of these](ci.md#the-jobs).

| Command | What it does |
| --- | --- |
| `pnpm format`, `pnpm format:check` | [Formats the code](format-your-code.md), or only checks it |
| `pnpm lint:changed` | Lints, which means looks for mistakes in, the files changed since `origin/main` |
| `pnpm lint` | Lints everything, then runs `check:structure` |
| `pnpm check:structure` | Tests that only read the web app's files, such as where each one sits |
| `pnpm lint:prune <files>` | After you fix an old lint error, lowers the count allowed in `eslint-suppressions.json` |
| `pnpm lint:suppressions <base>` | Fails if that file allows more errors than `<base>` does |
| `pnpm typecheck` | Checks the TypeScript types in every package |
| `pnpm knip` | Finds unused files, exports and packages. Run `pnpm install` first |
| `pnpm knip:production` | Finds files and exports that only a test uses, with [some gaps](run-the-tests.md#an-export-only-a-test-uses). [What to do about one](run-the-tests.md#an-export-only-a-test-uses) |
| `pnpm check:docs` | Finds [broken links and long pages](writing-pages.md#who-checks-what) |
| `pnpm docs:build`, `pnpm docs:dev` | Builds [the docs site](ci.md#the-docs-site), or runs it while you write |
| `pnpm check:base-web` | Type-checks `main`'s web app against your shared code |
| `pnpm db:check-migrations`, `pnpm lint:migrations`, `pnpm test:migrations` | [Check your migrations](change-the-database.md#check-it) |

## Test

| Command | What it does |
| --- | --- |
| `pnpm test`, `pnpm test:coverage` | [Unit and API tests](run-the-tests.md#run-everything) |
| `pnpm --filter @rota-ready/web e2e`, `e2e:isolated`, `e2e:dev-servers` | [The browser tests](run-the-journey.md) |
| `pnpm --filter @rota-ready/web screens` | [Compares the key screens](take-screen-pictures.md#check-the-key-screens) |
| `pnpm screenshots` | [Retakes the README pictures](take-screen-pictures.md#retake-the-readme-landing-page-and-shared-link-pictures) |
| `pnpm in-turn <command>` | [Runs a heavy test in its turn](run-the-tests.md#run-everything) |
| `pnpm test:scripts`, `pnpm test:hooks` | Tests the CI scripts and the hooks that limit AI agents |
| `pnpm test:file-times <base>` | Fails when a test file you changed is far slower than the rest. It reads the last test run's report |
| `pnpm prove-red <file> <old> <new> -- <command>` | Breaks one line, to show a test fails without it |

## Draft with AI

[Try Draft with AI](draft-with-ai.md) explains the first two. For the third, see **AI features** in [the agents' rules](../../AGENTS.md#ai-features).

| Command | What it does |
| --- | --- |
| `pnpm dev:claude-log` | Logs what the API sends Claude, the AI model, and what comes back |
| `pnpm --filter @rota-ready/api draft:cost` | Lists what each draft cost |
| `pnpm dev:draft-fairness [--runs <n>]` | Shows how fairly drafts share the work. **It costs money** unless you add `--scripted` |

## Pull requests and the board

AI agents use most of these. Apart from the phone test's, the script behind each, in [`.github/scripts/`](../../.github/scripts/), says at the top how to use it.

| Command | What it does |
| --- | --- |
| `pnpm wt <dir> [<branch>]`, `pnpm wt:done <dir>` | Adds or removes a worktree, a second copy of the code |
| `pnpm phone-test <pr>`, `phone-test:stop`, `phone-test:setup` | [Tries a PR on your phone](phone-testing.md) |
| `pnpm browser-review <brief.json> <folder>` | Has an [AI reviewer use the app](../../.claude/skills/browser-review/SKILL.md) |
| `pnpm pr:shot <pr> <png\|gif\|jpg\|webp>...` | Uploads pictures for a PR description |
| `pnpm pr:gif <dir> <journey file>` | [Records a GIF](run-the-journey.md#record-a-gif) |
| `pnpm ci:wait <pr>` | Waits for CI, then prints each check. `--main` does the same for `main`, and on a failure says how often each failed job failed there in 7 days |
| `pnpm pr:wait [<pr>]` | Waits for a merge |
| `pnpm pr:activity <since>` | Waits for a merge, a close, or your comment or review |
| `pnpm board` | [Reads and edits the project board](project-board.md) |
