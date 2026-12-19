#!/usr/bin/env bash
# Usage: in-turn.sh <command> [<argument>...]
# Runs a heavy test command once no other checkout on this machine is running one, and exits with its exit code.
# It leaves two processor threads free, so the computer stays usable meanwhile.
# The lock lasts as long as the command, so a killed run never blocks the next one.
# Without flock and taskset (macOS ships neither), it runs the command straight away.
set -euo pipefail

if [ $# -eq 0 ]; then
  echo "Usage: pnpm in-turn <command> [<argument>...]" >&2
  exit 2
fi

command -v flock >/dev/null && command -v taskset >/dev/null || exec "$@"

threads=$(nproc)
last_used=$((threads > 2 ? threads - 3 : threads - 1))

lock="${XDG_RUNTIME_DIR:-/tmp}/rota-ready-heavy-tests.lock"
flock --nonblock "$lock" true || echo "Waiting for another checkout's heavy tests to finish." >&2
exec flock --close "$lock" taskset --cpu-list "0-$last_used" "$@"
