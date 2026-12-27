#!/usr/bin/env bash
# Usage: lint-changed.sh
# Lints the files changed since the merge base with origin/main: committed, staged, unstaged and untracked.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
base=$(git merge-base origin/main HEAD)
patterns=('*.js' '*.mjs' '*.cjs' '*.ts' '*.tsx' '*.mts' '*.cts')

{
  git diff --name-only -z --diff-filter=ACMR "$base" -- "${patterns[@]}"
  git ls-files -z --others --exclude-standard -- "${patterns[@]}"
} | xargs -0 -r eslint --max-warnings 0 --no-warn-ignored --
