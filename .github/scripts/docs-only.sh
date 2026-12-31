#!/usr/bin/env bash
# Usage: docs-only.sh <base-ref>
# Prints docs_only=true when every file changed since the merge base with <base-ref> is documentation (a *.md file, or a
# file under docs/ or .claude/ that ESLint doesn't lint and the web app's build doesn't read), else
# docs_only=false. A missing or unknown base, or an empty diff, prints false, so CI runs everything.
set -uo pipefail

is_doc() {
  case $1 in
    *.js | *.mjs | *.cjs | *.ts | *.tsx) return 1 ;;
    docs/images/social-preview.png | docs/images/rota-grid.webp) return 1 ;;
    *.md | docs/* | .claude/*) return 0 ;;
    *) return 1 ;;
  esac
}

docs_only() {
  local merge_base changed file
  merge_base=$(git merge-base "$1" HEAD 2>/dev/null) || return 1
  changed=$(git diff --name-only --no-renames "$merge_base" HEAD) || return 1
  [ -n "$changed" ] || return 1
  while IFS= read -r file; do
    is_doc "$file" || return 1
  done <<<"$changed"
}

if docs_only "${1:-}"; then
  echo "docs_only=true"
else
  echo "docs_only=false"
fi
