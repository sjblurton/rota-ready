#!/usr/bin/env bash
# Usage: pr-activity.sh <since, such as 2026-12-21T16:56:00Z>
# Waits until, after <since>, a PR is merged or closed, or the person signed in to gh leaves a comment or a review,
# then prints what happened. Skips comments that start with "*Written by Claude Code.*", quoted or not.
# Exits 2 when GitHub can't be read ten times in a row.
set -euo pipefail

interval="${PR_ACTIVITY_INTERVAL:-60}"
max_failures=10

[[ $# -eq 1 && "$1" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ ]] || {
  echo "Usage: pnpm pr:activity <since, such as 2026-12-21T16:56:00Z>" >&2
  exit 64
}

export SINCE="$1"
errors=$(mktemp)
trap 'rm -f -- "$errors"' EXIT

theirs='select(.user.login == env.ME) | select((.body // "") | test("^(> )?\\*Written by Claude Code\\.\\*") | not)'

poll() {
  local closed comments inline reviews="" open pr review
  ME=$(gh api user --jq .login 2>"$errors") || return 1
  export ME
  closed=$(gh api 'repos/{owner}/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=50' \
    --jq '.[] | select(.closed_at > env.SINCE) | "\(if .merged_at then "MERGED" else "CLOSED" end) #\(.number) \(.title)"' 2>"$errors") || return 1
  comments=$(gh api --paginate "repos/{owner}/{repo}/issues/comments?since=$SINCE&per_page=100" \
    --jq ".[] | select(.created_at > env.SINCE) | $theirs | \"COMMENT \(.html_url)\n\(.body)\"" 2>"$errors") || return 1
  inline=$(gh api --paginate "repos/{owner}/{repo}/pulls/comments?since=$SINCE&per_page=100" \
    --jq ".[] | select(.created_at > env.SINCE) | $theirs | \"INLINE \(.html_url) \(.path):\(.line)\n\(.body)\"" 2>"$errors") || return 1
  open=$(gh pr list --limit 100 --json number --jq '.[].number' 2>"$errors") || return 1
  for pr in $open; do
    review=$(gh api --paginate "repos/{owner}/{repo}/pulls/$pr/reviews?per_page=100" \
      --jq ".[] | select((.submitted_at // \"\") > env.SINCE) | $theirs | select(.state != \"COMMENTED\" or (.body // \"\") != \"\") | \"REVIEW #$pr \(.state)\n\(.body)\"" 2>"$errors") || return 1
    reviews+="$review"$'\n'
  done
  found=$(printf '%s\n' "$closed" "$comments" "$inline" "$reviews" | sed '/^$/d')
}

failures=0
while :; do
  if poll; then
    failures=0
    [ -z "$found" ] || break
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

printf '%s\n' "$found"
