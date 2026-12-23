#!/usr/bin/env bash
# Usage: in-turn.sh [--full] <command> [<argument>...]
# Runs a heavy test command once no other checkout on this machine is running one, and exits with its exit code.
# It refuses a whole e2e run, one that names no test file or filter, unless --full comes first.
# It leaves two processor threads free, so the computer stays usable meanwhile.
# The command holds the lock, so the next run starts when the command ends or is killed.
# Inside another in-turn, or without flock and taskset (macOS ships neither), it runs the command straight away.
set -euo pipefail

full=
if [ "${1:-}" = --full ]; then
  full=1
  shift
fi

if [ $# -eq 0 ]; then
  echo "Usage: pnpm in-turn [--full] <command> [<argument>...]" >&2
  exit 2
fi

e2e_directory=$(dirname "${BASH_SOURCE[0]}")/../../apps/web/e2e

names_test_file() {
  local wanted=${1##*/} file name
  wanted=${wanted%%:*}
  if [[ $wanted == *.e2e.ts ]]; then
    return 0
  fi
  if [ -z "$wanted" ]; then
    return 1
  fi
  for file in "$e2e_directory"/*.e2e.ts; do
    name=${file##*/}
    if [[ ${name%.e2e.ts} == *"$wanted"* ]]; then
      return 0
    fi
  done
  return 1
}

runs_whole_e2e_suite() {
  while [ $# -gt 0 ] && [[ ${1##*/} != pnpm && ${1##*/} != playwright ]]; do
    shift
  done
  if [ $# -eq 0 ]; then
    return 1
  fi

  if [[ ${1##*/} == pnpm ]]; then
    shift
    while [[ ${1:-} == -* || ${1:-} == run || ${1:-} == exec ]]; do
      if [[ $1 == --filter || $1 == -F || $1 == --dir || $1 == -C ]]; then
        shift
      fi
      shift
    done
  fi

  local program=${1:-}
  if [[ ${program##*/} == playwright && ${2:-} == test ]]; then
    shift 2
  elif [[ ${1:-} == e2e || ${1:-} == e2e:* ]]; then
    shift
  else
    return 1
  fi

  local argument
  for argument in "$@"; do
    case $argument in
      *screens.config.ts | *screenshots.config.ts | -g | --grep | --grep=* | --last-failed | --only-changed* | --list | --help)
        return 1
        ;;
    esac
    if names_test_file "$argument"; then
      return 1
    fi
  done
}

if [ -n "${ROTA_READY_IN_TURN:-}" ]; then
  exec "$@"
fi

if [ -z "$full" ] && runs_whole_e2e_suite "$@"; then
  echo "in-turn: this runs the whole e2e suite. Run only the test files you added or changed, CI runs the rest:" >&2
  echo "  pnpm in-turn pnpm --filter @rota-ready/web e2e:isolated <file>" >&2
  echo "To run the whole suite on purpose: pnpm in-turn --full <command>" >&2
  exit 2
fi

if ! command -v flock >/dev/null || ! command -v taskset >/dev/null; then
  export ROTA_READY_IN_TURN=1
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
