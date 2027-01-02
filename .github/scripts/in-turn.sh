#!/usr/bin/env bash
# Usage: in-turn.sh [--full] [--browser-review] [--timeout <duration>] <command> [<argument>...]
# Runs a heavy test command once no other checkout on this machine is running one, and exits with its exit code.
# --browser-review, which browser-review.sh passes, is a queue of its own: a browser review waits only for another
# one, because it leaves the computer mostly idle and has its own ports and database.
# While it waits it says which folder and command hold the queue, and since when.
# --timeout takes what timeout(1) takes, such as 90 (seconds) or 10m. It starts when the command does, not while it waits.
# It refuses a whole e2e run, one that names no test file or filter, unless --full comes first.
# A refusal exits 126, which prove-red.sh reads as "the command couldn't run" and not as a red test.
# It leaves two processor threads free, so the computer stays usable meanwhile.
# The command holds the lock, so the next run starts when the command ends or is killed.
# Inside another in-turn of the same queue, or without flock and taskset (macOS ships neither), it runs the command straight away.
set -euo pipefail

full=
queue=heavy-tests
waiting_for="another checkout's heavy tests"
time_limit=
usage() {
  echo "Usage: pnpm in-turn [--full] [--timeout <duration>] <command> [<argument>...]" >&2
  exit 2
}
while true; do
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
    --timeout)
      [ $# -ge 2 ] || usage
      time_limit=$2
      shift 2
      ;;
    *) break ;;
  esac
done

[ $# -gt 0 ] || usage

# Asks timeout itself, which exits 125 for a duration it can't read, so a typo is refused before the wait and not after.
if [ -n "$time_limit" ]; then
  timeout_status=0
  timeout "$time_limit" true 2>/dev/null || timeout_status=$?
  if [ "$timeout_status" -eq 125 ]; then
    echo "in-turn: --timeout can't read '$time_limit'. Give seconds, such as 90, or minutes as 10m." >&2
    exit 126
  fi
fi

# --foreground keeps the command in the terminal's process group, so Ctrl-C still reaches it.
limit_time() {
  if [ -n "$time_limit" ]; then
    command=(timeout --foreground --verbose --kill-after=60 "$time_limit" "${command[@]}")
  fi
}
command=("$@")

if [ "${ROTA_READY_IN_TURN:-}" = "$queue" ]; then
  limit_time
  exec "${command[@]}"
fi

if [ -z "$full" ] && node "$(dirname "${BASH_SOURCE[0]}")/whole-e2e-run.mjs" "$@"; then
  echo "in-turn: this runs the whole e2e suite. Run only the test files you added or changed, CI runs the rest:" >&2
  echo "  pnpm in-turn pnpm --filter @rota-ready/web e2e:isolated <file>" >&2
  echo "To run the whole suite on purpose: pnpm in-turn --full <command>" >&2
  exit 126
fi

limit_time

if ! command -v flock >/dev/null || ! command -v taskset >/dev/null; then
  export ROTA_READY_IN_TURN=$queue
  exec "${command[@]}"
fi

threads=$(nproc)
last_used=$((threads > 2 ? threads - 3 : threads - 1))

lock_file="${XDG_RUNTIME_DIR:-/tmp}/rota-ready-$queue.lock"
# Apart from the lock file, which every waiting run empties when it opens it.
since_file="$lock_file.since"

# Only the open file that has the lock shows a "lock:" line, so a run that is only waiting is never taken for the holder.
# This reads the process itself, so it also names a run started by an older copy of this script.
holder_pid() {
  local info pid
  local -A holds=()
  for info in $(grep -ls '^lock:' /proc/[0-9]*/fdinfo/* || true); do
    pid=${info#/proc/}
    pid=${pid%%/*}
    if [ "/proc/$pid/fd/${info##*/}" -ef "$lock_file" ]; then
      holds[$pid]=1
    fi
  done
  for pid in "${!holds[@]}"; do
    if [ -z "${holds[$(ps -o ppid= -p "$pid" | tr -d ' ')]:-}" ]; then
      echo "$pid"
      return
    fi
  done
}

describe_holder() {
  local pid folder running since_pid= since= when
  pid=$(holder_pid)
  [ -n "$pid" ] || return 0
  folder=$(readlink "/proc/$pid/cwd")
  running=$(tr '\0\n' '  ' <"/proc/$pid/cmdline")
  read -r since_pid since 2>/dev/null <"$since_file" || true
  if [ "$since_pid" = "$pid" ]; then
    when="running since $since"
  else
    # An older copy of this script records nothing, so all there is to tell is when its process started, wait included.
    when="in the queue since $(date -d "$(ps -o lstart= -p "$pid")" '+%H:%M:%S')"
  fi
  printf 'Held by %s, %s:\n  %s\n' "$folder" "$when" "${running% }" >&2
}

exec {lock}>"$lock_file"
if ! flock --nonblock "$lock"; then
  echo "Waiting for $waiting_for to finish." >&2
  # The holder can end while it is being read, and saying nothing about it then is fine.
  describe_holder || true
  flock "$lock"
fi
echo "$$ $(date '+%H:%M:%S')" >"$since_file"

# Replacing this script with the command, lock included, sends Ctrl-C and every other signal straight to the command.
export ROTA_READY_IN_TURN=$queue
exec taskset --cpu-list "0-$last_used" "${command[@]}"
