#!/usr/bin/env bash
# Usage: prove-red.sh <file> <old> <new> -- <command> [args...]
#   Proves a test catches a break: replaces the one occurrence of <old> in <file> with <new>,
#   runs <command>, then puts <file> back byte for byte, even on Ctrl-C or a crashing command.
#   Paths are relative to where it runs (the repo root under `pnpm prove-red`).
# Exits 0 when the command went red, 1 when it stayed green (the test missed the break),
#   2 when the arguments are wrong, <old> isn't there exactly once, or the command couldn't start or was cut short
#   (exit 124 from timeout, 137 from a kill), because a test that didn't finish proves nothing.
set -euo pipefail

usage() {
  echo "Usage: pnpm prove-red <file> <old> <new> -- <command> [args...]" >&2
  exit 2
}

[[ $# -ge 5 && "$4" == "--" ]] || usage
file="$1"
old="$2"
new="$3"
shift 4

[[ -f "$file" ]] || { echo "prove-red: $file is not a file." >&2; exit 2; }
[[ -n "$old" ]] || { echo "prove-red: <old> is empty." >&2; exit 2; }

original="$(cat -- "$file"; printf x)"
original="${original%x}"

rest="$original"
count=0
while [[ "$rest" == *"$old"* ]]; do
  count=$((count + 1))
  rest="${rest#*"$old"}"
done
if [[ "$count" -ne 1 ]]; then
  echo "prove-red: <old> occurs $count times in $file; it must occur exactly once." >&2
  exit 2
fi

backup="$(mktemp)"
cp -p -- "$file" "$backup"

restored=false
restore() {
  if [[ "$restored" == false ]]; then
    cp -p -- "$backup" "$file"
    rm -f -- "$backup"
    restored=true
  fi
}
child=""
stop() {
  if [[ -n "$child" ]]; then
    kill -TERM "$child" 2>/dev/null || true
    wait "$child" 2>/dev/null || true
  fi
  restore
  echo "prove-red: $2; $file restored." >&2
  exit "$1"
}
trap restore EXIT
trap 'stop 130 interrupted' INT
trap 'stop 143 terminated' TERM

printf '%s' "${original/"$old"/"$new"}" >"$file"
echo "prove-red: broke $file; running:$(printf ' %q' "$@")" >&2

"$@" &
child=$!
status=0
wait "$child" || status=$?
child=""
restore

if [[ "$status" -eq 126 || "$status" -eq 127 ]]; then
  echo "prove-red: the command couldn't run (exit $status); $file restored." >&2
  exit 2
fi
if [[ "$status" -eq 124 || "$status" -eq 137 ]]; then
  echo "prove-red: the command was cut short (exit $status), which proves nothing; $file restored." >&2
  exit 2
fi
if [[ "$status" -ne 0 ]]; then
  echo "prove-red: RED. The command failed (exit $status) with the break in place; $file restored." >&2
  exit 0
fi
echo "prove-red: GREEN. The command passed with the break in place, so it doesn't catch it; $file restored." >&2
exit 1
