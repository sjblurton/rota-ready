# Handle dependency updates

This page is for whoever looks after the repo. It shows you how to deal with the weekly updates to the packages Rota Ready depends on, and with security warnings.

## What arrives

- **Update pull requests (PRs).** Dependabot, GitHub's update bot, opens them on Monday mornings for npm packages and GitHub Actions. npm's small updates arrive in one PR, and Actions updates in another. Packages that must move together, such as React and its types, get a PR of their own. So does any other major version, meaning one that may break things. The groups are in [`dependabot.yml`](../../.github/dependabot.yml), which also stops it offering a new major version of Prisma.
- **Security updates.** Dependabot's alerts and security PRs are turned on. A normal update waits 5 days after a release, but a security update doesn't.
- **A weekly audit.** On Mondays, [a workflow](../../.github/workflows/audit.yml) runs `pnpm audit --audit-level high`. A high or critical warning fails the run, and GitHub emails whoever last changed the schedule. It isn't a PR check, so it never blocks other work. You can also run it from the **Actions** tab.

Nothing merges itself.

## Deal with an update PR

1. Open the PR and read the release notes it links to.
2. Wait for CI, the checks GitHub runs on each PR.
3. Merge it or close it. **Merging deploys to production.** To stop a major version coming back, comment `@dependabot ignore this major version` on a PR that updates one package. On a grouped PR, such as React's, comment `@dependabot ignore <package> major version`. GitHub lists [Dependabot's comment commands](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-pull-request-comment-commands).

## When the pictures change

CI compares pictures of the app with saved ones. On a Dependabot PR a difference fails the **Key screens** check, and the CI report comment links a `changed-screens` download. Look at the new pictures.

- **Something looks broken:** don't merge. Fix it on the PR's branch, or close the PR.
- **They look right:** add the `accept-screens` label. CI commits them and runs again. If it says *Nothing to accept*, re-run the failed **Key screens** job. [How the label works](../testing-and-ci.md#dependency-updates) has the detail.

The label is refused on a PR that changes anything under `.github/`. Commit the pictures yourself, from a checkout of the PR's branch:

```sh
download=$(mktemp -d)
gh run download <run id from the CI report> -n changed-screens -D "$download"
cp -R "$download"/. apps/web/e2e/__screens__/
git add apps/web/e2e/__screens__
git commit -m "test(screens): update the key screens CI took"
git push origin HEAD:refs/heads/<the PR's branch>
```

Don't take the pictures again on your computer, because it draws them a little differently from CI's. Dependabot may stop updating a branch once someone else has pushed to it, so bring it up to date yourself if `main` moves.

Never add `SCREENS_PUSH_TOKEN`, the token that lets CI push pictures, to Dependabot's secrets. A bot's PR shouldn't hold a token that can push.

## When a version is too new

pnpm, which installs the packages, refuses a version published very recently. Don't get round it by lowering the minimum age pnpm asks for or adding a `minimumReleaseAgeExclude` entry. For a security fix, leave the warning and wait.

## Forced versions

Sometimes one package insists on a vulnerable version of another. `overrides` in [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml) force a fixed one.

| Package | Warning it fixes | Brought in by |
| --- | --- | --- |
| `cross-spawn` | critical and high, Windows only | ESLint, Prisma's tools, shadcn |
| `effect` | high | Prisma |
| `minimatch` | medium | ESLint and its plugins, shadcn |
| `mysql2` | high, only with a MySQL server, which we don't have | Prisma |

To see whether one is still needed, delete its line, then run `pnpm install` and `pnpm audit`. If the audit is clean, leave the line out and run `pnpm typecheck` and `pnpm build`. If the warning comes back, restore the line.
