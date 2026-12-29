#!/usr/bin/env bash
# Usage: push-screens.sh <screens dir>
# CI runs it after taking the screens, in ci.yml's Key screens job and in accept-screens.yml.
# Commits the screens this run rewrote to the PR branch, pushing with SCREENS_PUSH_TOKEN so the new commit gets its own CI run.
# Fails when NEEDS_ACCEPTING is true and a screen changed, when the token is set but the push fails,
# or when the screens changed again on CI's own commit.
# Writes outcome=unchanged|pushed|needs-accepting|no-token|main|fork|repeat|push-failed (and commit=<sha> when pushed) to GITHUB_OUTPUT.
set -euo pipefail

dir=$1
bot_name='github-actions[bot]'
bot_email='41898282+github-actions[bot]@users.noreply.github.com'
output=${GITHUB_OUTPUT:-/dev/stdout}

if [ -n "${TOKEN_EXPIRES:-}" ]; then
  days_left=$(( ($(date -d "$TOKEN_EXPIRES" +%s) - $(date +%s)) / 86400 ))
  if [ "$days_left" -le 14 ]; then
    echo "::warning::SCREENS_PUSH_TOKEN expires on $TOKEN_EXPIRES. Renew it with: bash .github/scripts/screens-token-wizard.sh"
  fi
fi

git add -- "$dir"
if git diff --cached --quiet HEAD -- "$dir"; then
  echo "outcome=unchanged" >> "$output"
  exit 0
fi

if [ "$BRANCH" = main ]; then
  echo "::warning::Screens changed, but CI never commits to main. Download the changed-screens artifact to see them."
  echo "outcome=main" >> "$output"
  exit 0
fi

if [ "$IS_FORK" = true ]; then
  echo "::warning::Screens changed, but CI never pushes to a fork's branch. Download the changed-screens artifact to see them."
  echo "outcome=fork" >> "$output"
  exit 0
fi

if [ "$(git log -1 --format=%ae)" = "$bot_email" ] && { [ "${NEEDS_ACCEPTING:-}" = true ] || [ -n "${TOKEN:-}" ]; }; then
  echo "::error::Screens changed again on CI's own screens commit, so a screen isn't the same from run to run. CI didn't push, to avoid a loop: make that screen deterministic."
  echo "outcome=repeat" >> "$output"
  exit 1
fi

if [ "${NEEDS_ACCEPTING:-}" = true ]; then
  names=$(git diff --cached --name-only --relative="$dir" HEAD | sed 's/\.png$//' | paste -sd ' ' | sed 's/ /, /g')
  message="This dependency update changed these pictures of the app: $names."
  message+="%0ASee them: the CI report comment on the PR links them, and they are the changed-screens download at the bottom of $RUN_URL"
  message+="%0AIf a screen is broken: don't merge until it is fixed on this branch."
  message+="%0AIf the new pictures are right: add the accept-screens label to the PR. CI then commits them and runs again, and Files changed shows each one before and after."
  echo "::error title=Pictures changed::$message"
  echo "outcome=needs-accepting" >> "$output"
  exit 1
fi

if [ -z "${TOKEN:-}" ]; then
  echo "::warning::Screens changed, but the SCREENS_PUSH_TOKEN secret isn't set, so CI didn't commit them. Download the changed-screens artifact to see them, and run bash .github/scripts/screens-token-wizard.sh to set the token up."
  echo "outcome=no-token" >> "$output"
  exit 0
fi

message=(-m "test(screens): update the key screens CI took")
if [[ $BRANCH == dependabot/* ]]; then
  message+=(-m "[dependabot skip]")
fi
git -c user.name="$bot_name" -c user.email="$bot_email" commit --quiet "${message[@]}"
if ! git push --quiet "https://x-access-token:${TOKEN}@github.com/${REPOSITORY}.git" "HEAD:refs/heads/${BRANCH}"; then
  echo "::error::CI couldn't push the changed screens. Either the branch moved on, and the newer commit's run takes them again, or SCREENS_PUSH_TOKEN has expired or lost Contents write: renew it with bash .github/scripts/screens-token-wizard.sh"
  echo "outcome=push-failed" >> "$output"
  exit 1
fi
{
  echo "outcome=pushed"
  echo "commit=$(git rev-parse HEAD)"
} >> "$output"
