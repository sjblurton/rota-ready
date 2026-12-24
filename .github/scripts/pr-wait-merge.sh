#!/usr/bin/env bash
# Usage: pr-wait-merge.sh [<pr>]
# Waits until <pr> is merged, or with no number until any PR is merged that was open at some point during the wait,
# then lists the PRs still open.
# Exits 1 when <pr> is closed without merging, and 2 when GitHub can't be read five times in a row.
# A rate limit doesn't count while waiting: it names the limit and waits it out.
# It reads GitHub over REST only.
set -euo pipefail

. "$(dirname -- "${BASH_SOURCE[0]}")/gh-limit.sh"

interval="${PR_WAIT_INTERVAL:-60}"
max_failures=5

[[ $# -le 1 && "${1:-1}" =~ ^[0-9]+$ ]] || { echo "Usage: pnpm pr:wait [<pr>]" >&2; exit 64; }

errors=$(mktemp)
trap 'rm -f -- "$errors"' EXIT

named="${1:-}"
watched="$named"
failures=0

poll() {
  merged=""
  local pr state open
  if [ -z "$named" ]; then
    open=$(gh api --paginate 'repos/{owner}/{repo}/pulls?state=open&per_page=100' --jq '.[].number' 2>"$errors") || return 1
    watched=$(printf '%s\n' $watched $open | sort -nu)
  fi
  for pr in $watched; do
    state=$(gh api "repos/{owner}/{repo}/pulls/$pr" --jq 'if .merged_at then "MERGED" else (.state | ascii_upcase) end' 2>"$errors") || return 1
    case $state in
      MERGED) merged="$merged #$pr" ;;
      CLOSED)
        [ -z "$named" ] || { echo "#$pr was closed without merging." >&2; exit 1; }
        watched=$(printf '%s\n' $watched | grep -vx "$pr" || true)
        ;;
    esac
  done
}

last_notice=""
while :; do
  if poll; then
    failures=0
    [ -z "$merged" ] || break
  elif notice=$(limit_notice core "$errors"); then
    [ "$notice" = "$last_notice" ] || echo "$notice" >&2
    last_notice=$notice
  else
    failures=$((failures + 1))
    if [ "$failures" -ge "$max_failures" ]; then
      echo "Could not read PRs from GitHub $max_failures times in a row:" >&2
      cat "$errors" >&2
      exit 2
    fi
  fi
  sleep "$interval"
done

echo "Merged:$merged"
echo "Still open:"
gh api --paginate 'repos/{owner}/{repo}/pulls?state=open&per_page=100' \
  --jq '.[] | "  #\(.number) \(.title)\(if .draft then " (draft)" else "" end)"' 2>"$errors" || {
  limit_notice core "$errors" >&2 || cat "$errors" >&2
  exit 2
}
