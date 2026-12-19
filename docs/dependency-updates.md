# Dependency updates and security warnings

## What runs

- **Dependabot version updates** (`.github/dependabot.yml`): every Monday at 06:00 London time it opens PRs for npm packages (the root and every `apps/*` and `packages/*` folder) and for the GitHub Actions the workflows use.
  - One PR for all minor and patch updates. Each major update gets its own PR.
  - Prisma, React and TanStack packages are each one PR, whatever the version bump, because they must move together.
  - Dependabot waits 5 days after a release before suggesting it (`cooldown`). That wait doesn't apply to security updates.
- **Weekly audit** (`.github/workflows/audit.yml`): every Monday at 07:00 UTC it runs `pnpm audit --audit-level high`. A high or critical warning fails the run, and GitHub emails the person who last edited the schedule. It isn't a PR check, so a warning published overnight never blocks unrelated work. Run it by hand from the Actions tab (*Run workflow*).
- **Nothing merges itself.** The Owner reads each PR, waits for CI, and merges. Merging deploys to production.

## What the Owner does with a bot PR

1. Open the PR and read the release notes Dependabot links.
2. Wait for CI. A bot's PR has no Actions secrets, so CI doesn't commit changed key screens to it (`push-screens.sh` reports `no-token` and passes). If the PR changes how a screen looks, run `pnpm screens` on the branch or download the `changed-screens` artifact and look at it.
3. Merge it, or close it. Closing a major-version PR with `@dependabot ignore this major version` stops Dependabot proposing it again.

## pnpm's release-age check

pnpm refuses to install a version that is too new. Never add a `minimumReleaseAgeExclude` entry or lower the age to get a bot PR through. When a security fix is too new to install, leave pnpm's warning and wait.

## Overrides

`overrides` in `pnpm-workspace.yaml` force a fixed version of a package a parent still pins to a vulnerable one. Each is listed with the day it can go in the PR that adds it. Remove one when `pnpm why <package>` shows every parent already asks for a fixed version, then run `pnpm audit`.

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
