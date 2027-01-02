#!/usr/bin/env bash
# Usage: check-base-web.sh [base-ref]   (default origin/main)
set -euo pipefail

base_ref=${1:-origin/main}
repo=$(git rev-parse --show-toplevel)
scripts=$(dirname "$(realpath "$0")")
base=$(mktemp -d)
output=$(mktemp)
base_validation=$(mktemp)
base_codes=$(mktemp)
cleanup() {
  cd "$repo"
  git -C "$repo" worktree remove --force "$base" 2>/dev/null || true
  rm -rf "$base" "$output" "$base_validation" "$base_codes"
  git -C "$repo" worktree prune || true
}
trap cleanup EXIT

echo "Type-checking $base_ref's web app against this PR's packages/shared."

git worktree add --quiet --detach "$base" "$base_ref"
rm -rf "${base:?}/packages/shared/src"
cp -R "$repo/packages/shared/src" "$base/packages/shared/src"
cp "$repo/packages/shared/package.json" "$base/packages/shared/package.json"
cp "$repo/pnpm-lock.yaml" "$base/pnpm-lock.yaml"
validation=packages/shared/src/system/validation.ts
git show "$base_ref:$validation" >"$base_validation" 2>/dev/null || true
node "$scripts/base-web-new-messages.mjs" "$base_validation" "$repo/$validation" "$base/apps/web/src/i18n/locales/en.json"
error_codes=packages/shared/src/system/api-error.ts
git show "$base_ref:$error_codes" >"$base_codes" 2>/dev/null || true
node "$scripts/base-web-new-error-codes.mjs" "$base_codes" "$repo/$error_codes" "$base/apps/web/src/i18n/api-error-message.ts"

cd "$base"
pnpm install --no-frozen-lockfile
typecheck_web() {
  pnpm --filter @rota-ready/web exec tsc -b tsconfig.ui.json --pretty false &&
    pnpm --filter @rota-ready/web exec tsc --noEmit --pretty false
}
if typecheck_web >"$output" 2>&1; then
  echo "$base_ref's web app type-checks against this PR's packages/shared."
  exit 0
fi
if ! grep -q 'error TS' "$output"; then
  echo "::error::The typecheck of $base_ref's web app failed without a TypeScript error. Its output follows."
  cat "$output"
  exit 1
fi
if node "$scripts/base-web-report.mjs" "$base_ref" <"$output"; then
  echo "$base_ref's web app has no type error from this PR's packages/shared."
  exit 0
fi
echo "::error::$base_ref's web app no longer type-checks against this PR's packages/shared. Keep the old field or endpoint and remove it in a follow-up PR (ADR-0006)."
echo "--- tsc output ---"
cat "$output"
exit 1
