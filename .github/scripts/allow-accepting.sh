#!/usr/bin/env bash
# Usage: REPO=<owner/repo> PR=<number> bash allow-accepting.sh
# Fails when the PR changes anything under .github/: its updated actions would run beside the token that pushes the pictures.
# accept-screens.yml runs the base branch's copy, before any action runs.
set -euo pipefail

files=$(gh api --paginate "repos/$REPO/pulls/$PR/files" --jq '.[] | .filename, (.previous_filename // empty)')
if grep -q '^\.github/' <<<"$files"; then
  message="The accept-screens label can't be used here: this PR changes files under .github/, so an updated action could reach the token that pushes."
  message+="%0AInstead, copy the changed-screens download over apps/web/e2e/__screens__/ and commit it to this branch (docs/dependency-updates.md has the commands, no force push), or make the same update in a PR of your own, where CI commits the pictures."
  echo "::error title=Label refused::$message"
  exit 1
fi
