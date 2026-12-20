#!/usr/bin/env bash
# Usage: in-turn.sh <command> [<argument>...]
# Runs a heavy test command once no other checkout on this machine is running one, and exits with its exit code.
# It leaves two processor threads free, so the computer stays usable meanwhile.
# The command holds the lock, so the next run starts when the command ends or is killed.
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

# Replacing this script with the command, lock included, sends Ctrl-C and every other signal straight to the command.
export ROTA_READY_IN_TURN=1
exec taskset --cpu-list "0-$last_used" "$@"
