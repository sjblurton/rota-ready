#!/usr/bin/env bash
# Usage: in-turn.sh <command> [<argument>...]
# Runs a heavy test command once no other checkout on this machine is running one, and exits with its exit code.
# It leaves two processor threads free, so the computer stays usable meanwhile.
# Stopping it stops the command and everything it started, then lets the next run go.
# Inside another in-turn, or without flock and taskset (macOS ships neither), it runs the command straight away.
set -euo pipefail

if [ $# -eq 0 ]; then
  echo "Usage: pnpm in-turn <command> [<argument>...]" >&2
  exit 2
fi

if [ -n "${ROTA_READY_IN_TURN:-}" ] || ! command -v flock >/dev/null || ! command -v taskset >/dev/null; then
  exec "$@"
fi

threads=$(nproc)
last_used=$((threads > 2 ? threads - 3 : threads - 1))

exec {lock}>"${XDG_RUNTIME_DIR:-/tmp}/rota-ready-heavy-tests.lock"
if ! flock --nonblock "$lock"; then
  echo "Waiting for another checkout's heavy tests to finish." >&2
  flock "$lock"
fi

# Job control gives the command a process group of its own, so one signal reaches everything it started.
set -m
ROTA_READY_IN_TURN=1 taskset --cpu-list "0-$last_used" "$@" </dev/null {lock}>&- &
command=$!
trap 'kill -TERM -- "-$command" 2>/dev/null || true' TERM INT HUP

status=0
while kill -0 "$command" 2>/dev/null; do
  status=0
  wait "$command" || status=$?
done
exit "$status"
