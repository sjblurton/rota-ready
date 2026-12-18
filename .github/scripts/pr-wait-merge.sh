#!/usr/bin/env bash
# Usage: pr-wait-merge.sh [<pr>]
# Waits until <pr> is merged, or until any PR that is open now is merged, then lists the PRs still open.
# Exits 1 when <pr> is closed without merging, or when no PR is open to wait for.
set -euo pipefail

interval="${PR_WAIT_INTERVAL:-60}"

quiet_gh() {
  gh "$@" 2>/dev/null
}

[[ $# -le 1 && "${1:-1}" =~ ^[0-9]+$ ]] || { echo "Usage: pnpm pr:wait [<pr>]" >&2; exit 64; }

if [ $# -eq 1 ]; then
  watched=$1
else
  watched=$(quiet_gh pr list --json number --jq '.[].number')
  [ -n "$watched" ] || { echo "No PR is open." >&2; exit 1; }
fi

merged=""
while [ -z "$merged" ]; do
  closed=0
  for pr in $watched; do
    state=$(quiet_gh pr view "$pr" --json state --jq .state) || state=""
    [ "$state" = MERGED ] && merged="$merged #$pr"
    [ "$state" = CLOSED ] && closed=$((closed + 1))
  done
  [ -n "$merged" ] && break
  if [ "$closed" -eq "$(wc -w <<<"$watched")" ]; then
    echo "Closed without merging: $(xargs <<<"$watched")" >&2
    exit 1
  fi
  sleep "$interval"
done

echo "Merged:$merged"
echo "Still open:"
quiet_gh pr list --json number,title,isDraft --jq '.[] | "  #\(.number) \(.title)\(if .isDraft then " (draft)" else "" end)"'
