#!/usr/bin/env bash
# Usage: browser-review.sh <brief.json> <out folder>
#   Starts the journey tests' own copy of the app, seeds it, and lets a reviewer that can only use the app
#   look at the screens the brief names. Writes report.md, the pictures and the transcript into the folder.
#   Run by hand with `pnpm browser-review`, as the `browser-review` skill says. Waits for another browser review only (in-turn.sh).
set -euo pipefail

if [[ $# -ne 2 || ! -f "$1" ]]; then
  echo "Usage: pnpm browser-review <brief.json> <out folder>" >&2
  exit 2
fi

BROWSER_REVIEW_BRIEF="$(realpath -- "$1")"
BROWSER_REVIEW_OUT="$(realpath -m -- "$2")"
export BROWSER_REVIEW_BRIEF BROWSER_REVIEW_OUT

if [[ -e "$BROWSER_REVIEW_OUT" && -n "$(ls -A -- "$BROWSER_REVIEW_OUT")" ]]; then
  echo "browser-review: $2 is not empty. Name a new or empty folder, so an old run's pictures aren't taken for this one's." >&2
  exit 2
fi

exec "$(dirname "${BASH_SOURCE[0]}")/in-turn.sh" --browser-review pnpm --filter @rota-ready/web exec playwright test -c playwright.browser-review.config.ts browser-review.review.ts
