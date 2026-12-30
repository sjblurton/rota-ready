#!/usr/bin/env bash
# Usage: pr-gif.sh <folder> <journey file> [<playwright argument>...]
#   Runs the journey with E2E_GIFS set, so each startGif recording in it writes <folder>/<name>.gif.
#   Waits its turn, as every Playwright run does (in-turn.sh).
set -euo pipefail

if [[ $# -lt 2 ]]; then
  echo "Usage: pnpm pr:gif <folder> <journey file> [<playwright argument>...]" >&2
  exit 2
fi

E2E_GIFS="$(realpath -m -- "$1")"
export E2E_GIFS
shift

exec "$(dirname "${BASH_SOURCE[0]}")/in-turn.sh" pnpm --filter @rota-ready/web e2e:isolated "$@"
