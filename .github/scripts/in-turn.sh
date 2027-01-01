#!/usr/bin/env bash
# Usage: in-turn.sh [--full | --browser-review] <command> [<argument>...]
# Runs a heavy test command once no other checkout on this machine is running one, and exits with its exit code.
# --browser-review, which browser-review.sh passes, is a queue of its own: a browser review waits only for another
# one, because it leaves the computer mostly idle and has its own ports and database.
# It refuses a whole e2e run, one that names no test file or filter, unless --full comes first.
# A refusal exits 126, which prove-red.sh reads as "the command couldn't run" and not as a red test.
# It leaves two processor threads free, so the computer stays usable meanwhile.
# The command holds the lock, so the next run starts when the command ends or is killed.
# Inside another in-turn of the same queue, or without flock and taskset (macOS ships neither), it runs the command straight away.
set -euo pipefail

full=
queue=heavy-tests
waiting_for="another checkout's heavy tests"
case "${1:-}" in
  --full)
    full=1
    shift
    ;;
  --browser-review)
    queue=browser-review
    waiting_for="another browser review"
    shift
    ;;
esac

if [ $# -eq 0 ]; then
  echo "Usage: pnpm in-turn [--full] <command> [<argument>...]" >&2
  exit 2
fi

if [ "${ROTA_READY_IN_TURN:-}" = "$queue" ]; then
  exec "$@"
fi

if [ -z "$full" ] && node "$(dirname "${BASH_SOURCE[0]}")/whole-e2e-run.mjs" "$@"; then
  echo "in-turn: this runs the whole e2e suite. Run only the test files you added or changed, CI runs the rest:" >&2
  echo "  pnpm in-turn pnpm --filter @rota-ready/web e2e:isolated <file>" >&2
  echo "To run the whole suite on purpose: pnpm in-turn --full <command>" >&2
  exit 126
fi

if ! command -v flock >/dev/null || ! command -v taskset >/dev/null; then
  export ROTA_READY_IN_TURN=$queue
  exec "$@"
fi

threads=$(nproc)
last_used=$((threads > 2 ? threads - 3 : threads - 1))

exec {lock}>"${XDG_RUNTIME_DIR:-/tmp}/rota-ready-$queue.lock"
if ! flock --nonblock "$lock"; then
  echo "Waiting for $waiting_for to finish." >&2
  flock "$lock"
fi

# Replacing this script with the command, lock included, sends Ctrl-C and every other signal straight to the command.
export ROTA_READY_IN_TURN=$queue
exec taskset --cpu-list "0-$last_used" "$@"
