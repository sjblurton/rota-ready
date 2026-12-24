#!/usr/bin/env bash
# Usage: pr-activity.sh <since, such as 2026-12-21T16:56:00Z>
# Waits until, at or after <since>, a PR is merged or closed, or the person signed in to gh leaves a comment or a review,
# then prints what happened. The last line, "NEXT <time>", is the <since> for the next run, so nothing falls between two runs.
# Skips comments whose first line is only "*Written by Claude Code.*", quoted or not. A quote reply to one still counts.
# Exits 2 when GitHub can't be read ten times in a row. A rate limit doesn't count: it names the limit and waits it out.
# It reads GitHub over REST only.
set -euo pipefail

. "$(dirname -- "${BASH_SOURCE[0]}")/gh-limit.sh"

interval="${PR_ACTIVITY_INTERVAL:-60}"
max_failures=10

[[ $# -eq 1 && "$1" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ ]] || {
  echo "Usage: pnpm pr:activity <since, such as 2026-12-21T16:56:00Z>" >&2
  exit 64
}

export SINCE="$1"
errors=$(mktemp)
trap 'rm -f -- "$errors"' EXIT

written_by_claude='^(> )?\\*Written by Claude Code\\.\\*[ \\t]*\\r?(\\n[ \\t]*\\r?\\n|\\n?$)'
theirs="select(.user.login == env.ME) | select((.body // \"\") | test(\"$written_by_claude\") | not)"

poll() {
  local closed comments open pr reviews review inline answers=""
  next=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  ME=$(gh api user --jq .login 2>"$errors") || return 1
  export ME
  open=$(gh api --paginate 'repos/{owner}/{repo}/pulls?state=open&per_page=100' --jq '.[].number' 2>"$errors") || return 1
  closed=$(gh api 'repos/{owner}/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=50' \
    --jq '.[] | select(.closed_at >= env.SINCE) | "\(if .merged_at then "MERGED" else "CLOSED" end) #\(.number) \(.title)"' 2>"$errors") || return 1
  comments=$(gh api --paginate "repos/{owner}/{repo}/issues/comments?since=$SINCE&per_page=100" \
    --jq ".[] | select(.created_at >= env.SINCE) | $theirs | \"COMMENT \(.html_url)\n\(.body)\"" 2>"$errors") || return 1
  for pr in $(printf '%s\n' "$open" "$(sed -nE 's/^(MERGED|CLOSED) #([0-9]+) .*/\2/p' <<<"$closed")" | sort -nu); do
    reviews=$(gh api --paginate "repos/{owner}/{repo}/pulls/$pr/reviews?per_page=100" \
      --jq '.[] | select(.user.login == env.ME and (.submitted_at // "") >= env.SINCE) | .id' 2>"$errors") || return 1
    for review in $reviews; do
      answers+=$(gh api "repos/{owner}/{repo}/pulls/$pr/reviews/$review" \
        --jq "$theirs | select(.state != \"COMMENTED\" or (.body // \"\") != \"\") | \"REVIEW #$pr \(.state)\n\(.body)\"" 2>"$errors")$'\n' || return 1
      inline=$(gh api --paginate "repos/{owner}/{repo}/pulls/$pr/reviews/$review/comments?per_page=100" \
        --jq ".[] | $theirs | \"INLINE \(.html_url) \(.path)\n\(.body)\"" 2>"$errors") || return 1
      answers+="$inline"$'\n'
    done
  done
  found=$(printf '%s\n' "$closed" "$comments" "$answers" | sed '/^$/d')
}

failures=0
last_notice=""
while :; do
  if poll; then
    failures=0
    [ -z "$found" ] || break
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

printf '%s\n' "$found" "NEXT $next"
