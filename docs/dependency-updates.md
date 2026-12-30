# Dependency updates and security warnings

## What runs

- **Dependabot version updates** (`.github/dependabot.yml`): every Monday at 06:00 London time it opens PRs for npm packages (one entry for the repo root, which also covers every `apps/*` and `packages/*` package) and for the GitHub Actions the workflows and the composite actions in `.github/actions/` use. GitHub's docs support globs in `directories` but don't say `/.github/actions/*` is scanned, so check that the first Actions PR covers `jdx/mise-action` in `install-and-start-supabase`.
  - One PR for all minor and patch updates. Each major update gets its own PR.
  - Packages that must move together are one PR each, whatever the version bump, because a major update of one alone can't pass CI: ESLint (`eslint`, `@eslint/*`, `typescript-eslint`, `eslint-plugin-*`), Prisma, React with its types, TanStack, Vitest, Tailwind, Vite with its React and Babel plugins, i18next with react-i18next, react-hook-form with its resolvers, pino with its plugins, `pg` with `@types/pg`, and `express` with `@types/express`. ESLint also gets its own PR because a newer one needs code changes (the newest release at the time broke `pnpm lint` and `pnpm typecheck`), so it must not hold up the small updates. Pairs I didn't group because I couldn't show they must match: Playwright and `@axe-core/playwright`, `date-fns` and `react-day-picker`.
  - GitHub puts a package in the first group it matches ([options reference](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference)), and `minor-and-patch` also lists all these packages in `exclude-patterns`, so none can land in both.
  - Why one `directory: /` and not `directories`: the options reference says `directories` gives separate PRs per directory unless `group-by: dependency-name`, so `zod`, which three `package.json` files use, could open three PRs that conflict on the one lockfile. Dependabot's own file fetcher ([`file_fetcher.rb`](https://github.com/dependabot/dependabot-core/blob/main/npm_and_yarn/lib/dependabot/npm_and_yarn/file_fetcher.rb)) reads `pnpm-workspace.yaml` and fetches each workspace package's `package.json` from the root, so the root entry should cover them all. The docs don't say this in words, so on the first run check that one PR for `zod` edits all three `package.json` files and the lockfile, and that a package only a workspace package uses (such as `react`) shows up at all. If one is missing, switch back to `directories` with `group-by: dependency-name` on the groups.
  - Dependabot waits 5 days after a release before suggesting it (`cooldown`). That wait doesn't apply to security updates.
- **Weekly audit** (`.github/workflows/audit.yml`): every Monday at 07:00 UTC it runs `pnpm audit --audit-level high`. A high or critical warning fails the run, and GitHub emails the person who last edited the schedule. It isn't a PR check, so a warning published overnight never blocks unrelated work. Run it by hand from the Actions tab (*Run workflow*).
- **Nothing merges itself.** The Owner reads each PR, waits for CI, and merges. Merging deploys to production.

## What the Owner does with a bot PR

1. Open the PR and read the release notes Dependabot links.
2. Wait for CI. If the update changes a picture (a key screen, help screenshot or component), **Key screens** fails and nothing is committed to the branch. The job's error and the CI report comment name the pictures and link the `changed-screens` download ([Dependency updates](testing-and-ci.md#dependency-updates)). Look at them, then:
   - **A screen is broken:** don't merge. Fix it with a commit on the bot's branch, or close the PR.
   - **The new pictures are right:** add the `accept-screens` label. CI commits them to the branch and runs again, and **Files changed** shows each one before and after. If **Accept new pictures** fails with *Nothing to accept* instead, re-run the failed **Key screens** job.
   - **The PR changes anything under `.github/`**, such as a GitHub Actions update: the label is refused. From a worktree on the bot's branch (or ask Claude to do it), copy the download over the committed pictures. It keeps their folders.
     ```bash
     download=$(mktemp -d)
     gh run download <run id from the CI report> -n changed-screens -D "$download"
     cp -R "$download"/. apps/web/e2e/__screens__/
     git add apps/web/e2e/__screens__
     git commit -m "test(screens): update the key screens CI took"
     git push origin HEAD:refs/heads/<the bot's branch>
     ```
     Don't retake the pictures locally: CI's runner draws them differently ([Key screens](testing-and-ci.md#key-screens)). Your push starts a new run, which should pass. Dependabot may stop rebasing a branch someone else pushed to, so rebase it yourself if `main` moves.
3. Merge it, or close it. Closing a major-version PR with `@dependabot ignore this major version` stops Dependabot proposing it again.

## pnpm's release-age check

pnpm refuses to install a version that is too new. Never add a `minimumReleaseAgeExclude` entry or lower the age to get a bot PR through. When a security fix is too new to install, leave pnpm's warning and wait.

## Overrides

`overrides` in `pnpm-workspace.yaml` force a fixed version of a package a parent still pins to a vulnerable one. Today:

| Override | Why | Brought in by |
|---|---|---|
| `cross-spawn` to `^7.1.1` | critical and high advisories, Windows only | ESLint, Prisma's tools |
| `effect` to `^3.22.1` | high advisory | Prisma's config loader |
| `minimatch` 11.0.x to `^11.0.25` | medium advisory | ESLint, typescript-eslint, eslint-plugin-unicorn, the shadcn CLI |
| `mysql2` to `3.25.0` | high advisory, needs a MySQL server, so it can't reach us | the Prisma CLI (7.10.1 pins 3.24.4) |

`pnpm why` shows versions after overrides, so it can't tell you whether one is still needed. To test one: delete its line from `pnpm-workspace.yaml`, run `pnpm install`, then `pnpm audit`. If the audit is clean, keep the line out and run typecheck and build (CI lints); if it reports that package again, put the line back.

## What Dependabot can read in our lockfile

pnpm 12 writes `pnpm-lock.yaml` as two YAML documents: the first holds pnpm's own packages, the second our dependencies. GitHub's pages disagree about what that costs us:

- Version updates work with pnpm 11 and 12.
- GitHub's docs say the dependency graph doesn't detect dependencies in a two-document lockfile, so Dependabot alerts and security updates aren't created for them.
- A GitHub maintainer wrote on 3 November 2026 that the parsing is fixed on GitHub.com, and a docs issue from 8 December 2026 repeats that. Users report some alerts with the wrong scope (runtime or development), and a stale graph needs a manual refresh.

Neither is confirmed for this repo: Dependabot alerts are off, so we have no alert list to check. The Owner steps below turn them on and show what GitHub sees. The weekly audit is the backstop when alerts don't appear: it reads the lockfile itself.

If alerts stay empty after the refresh, the fallback is a single-document lockfile (`pmOnFail: ignore` in `pnpm-workspace.yaml`, which others report works), or Renovate.

## Settings only the Owner can turn on

In the repository's **Settings** → **Advanced Security** (or **Code security**):

1. Turn on **Dependency graph**.
2. Turn on **Dependabot alerts**.
3. Turn on **Dependabot security updates**.
4. After a few minutes, open **Security** → **Dependabot** and use **Refresh Dependabot alerts** if it is empty.
5. Open **Insights** → **Dependency graph** and check that `cross-spawn`, `minimatch` and `effect` are listed.

Dependabot version updates need no setting: the config file turns them on once it is on `main`.

Do not copy `SCREENS_PUSH_TOKEN` into **Dependabot secrets**. A bot's PR should not hold a token that can push to branches.

## Sources

- [Dependabot options reference](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference): groups, cooldown, schedule, `directories`.
- [Troubleshooting Dependabot on GitHub Actions](https://docs.github.com/en/code-security/dependabot/troubleshooting-dependabot/troubleshooting-dependabot-on-github-actions): a Dependabot-triggered run gets a read-only `GITHUB_TOKEN` and only Dependabot secrets.
- [Supported ecosystems](https://docs.github.com/en/code-security/reference/supply-chain-security/supported-ecosystems-and-repositories): pnpm v7 to v12 listed for version and security updates.
- [dependabot-core #15904](https://github.com/dependabot/dependabot-core/issues/15904) and [github/docs #47256](https://github.com/github/docs/issues/47256): the two-document lockfile.
