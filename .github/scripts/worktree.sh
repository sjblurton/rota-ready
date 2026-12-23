#!/usr/bin/env bash
# Usage: worktree.sh <dir> [<branch>]
#   Makes a detached worktree at <dir> on origin/<branch> (default origin/main),
#   copies the main checkout's .env into it, and installs (which also generates the Prisma client).
#   Detached, so the branch stays free for the user to check out. Push with
#   `git push origin HEAD:refs/heads/<branch>`, then `pnpm wt:done <dir>`.
# Usage: worktree.sh --done <dir>
#   Removes <dir> once everything in it is committed and pushed.
set -euo pipefail

main_checkout="$(cd "$(git rev-parse --path-format=absolute --git-common-dir)/.." && pwd)"

if [[ "${1:-}" == "--done" ]]; then
  dir="${2:?Usage: worktree.sh --done <dir>}"
  if [[ -n "$(git -C "$dir" status --porcelain --untracked-files=no)" ]]; then
    echo "$dir has uncommitted changes: commit or discard them first." >&2
    exit 1
  fi
  git -C "$dir" fetch -q origin
  if [[ -z "$(git -C "$dir" branch -r --contains HEAD)" ]]; then
    echo "$dir has commits no remote branch holds: push with \`git push origin HEAD:refs/heads/<branch>\` first." >&2
    exit 1
  fi
  git -C "$main_checkout" worktree remove --force "$dir"
  echo "Removed $dir."
  exit 0
fi

dir="${1:?Usage: worktree.sh <dir> [<branch>]}"
branch="${2:-main}"

git -C "$main_checkout" fetch -q origin
git -C "$main_checkout" worktree add -q --detach "$dir" "origin/$branch"
if [[ -f "$main_checkout/.env" ]]; then
  cp "$main_checkout/.env" "$dir/.env"
fi
cd "$dir"
pnpm install --frozen-lockfile --prefer-offline >/dev/null
echo "Worktree ready at $dir, detached on origin/$branch."
