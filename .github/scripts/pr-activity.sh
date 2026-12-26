#!/usr/bin/env bash
# Usage: pr-activity.sh <since, such as 2026-12-21T16:56:00Z>
#        pr-activity.sh --unsent   prints every PENDING line comment at once, reported before or not, and exits.
# Waits until, at or after <since>, a PR is merged or closed, or the person signed in to gh leaves a comment or a review,
# or until they have saved a line comment in a review they have not sent (PENDING), then prints what happened.
# The last line, "NEXT <time>", is the <since> for the next run, so nothing falls between two runs.
# Line comments are noted in <git common dir>/pr-activity-reported, so sending the review does not print them again.
# An edit to its text prints it again, as does a <since> earlier than the NEXT of the run that printed it.
# Skips comments whose first line is only "*Written by Claude Code.*", quoted or not. A quote reply to one still counts.
# Exits 2 when GitHub can't be read ten times in a row. A rate limit doesn't count: it names the limit and waits it out.
# It reads GitHub over REST only.
set -euo pipefail

. "$(dirname -- "${BASH_SOURCE[0]}")/gh-limit.sh"

interval="${PR_ACTIVITY_INTERVAL:-60}"
max_failures=10

[[ $# -eq 1 && "$1" =~ ^(--unsent|[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z)$ ]] || {
  echo "Usage: pnpm pr:activity <since, such as 2026-12-21T16:56:00Z, or --unsent>" >&2
  exit 64
}

export SINCE="$1" MERGED_WITHIN=3600
unsent=""
if [ "$1" = --unsent ]; then
  unsent=yes SINCE=9999-12-31T23:59:59Z MERGED_WITHIN=604800
fi
errors=$(mktemp)
trap 'rm -f -- "$errors"' EXIT

reported_file="$(git rev-parse --git-common-dir)/pr-activity-reported"
touch "$reported_file"
reported=""
if [ -z "$unsent" ]; then
  reported=$(awk '$2 <= ENVIRON["SINCE"] { last[$1] = $3 } END { for (id in last) print id ":" last[id] }' "$reported_file")
fi

written_by_claude='^(> )?\\*Written by Claude Code\\.\\*[ \\t]*\\r?(\\n[ \\t]*\\r?\\n|\\n?$)'
theirs="select(.user.login == env.ME) | select((.body // \"\") | test(\"$written_by_claude\") | not)"

poll() {
  local closed page batch comments="" open pr reviews review state label inline id text body hash key answers=""
  keys=""
  next=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  ME=$(gh api user --jq .login 2>"$errors") || return 1
  export ME
  open=$(gh api --paginate 'repos/{owner}/{repo}/pulls?state=open&per_page=100' --jq '.[].number' 2>"$errors") || return 1
  closed="" page=1
  while :; do
    batch=$(gh api "repos/{owner}/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=50&page=$page" \
      --jq '(.[] | if .closed_at >= env.SINCE then "\(if .merged_at then "MERGED" else "CLOSED" end) #\(.number) \(.title)"
        elif .closed_at >= (now - (env.MERGED_WITHIN | tonumber) | todate) then "RECENT #\(.number) " else empty end),
        (if length == 50 and .[-1].updated_at >= (now - (env.MERGED_WITHIN | tonumber) | todate) then "MORE" else empty end)' 2>"$errors") || return 1
    closed+=$batch$'\n'
    [ -n "$unsent" ] && grep -qx MORE <<<"$batch" || break
    page=$((page + 1))
  done
  if [ -z "$unsent" ]; then
    comments=$(gh api --paginate "repos/{owner}/{repo}/issues/comments?since=$SINCE&per_page=100" \
      --jq ".[] | select(.created_at >= env.SINCE) | $theirs | \"COMMENT \(.html_url)\n\(.body)\"" 2>"$errors") || return 1
  fi
  for pr in $(printf '%s\n' "$open" "$(sed -nE 's/^(MERGED|CLOSED|RECENT) #([0-9]+) .*/\2/p' <<<"$closed")" | sort -nu); do
    reviews=$(gh api --paginate "repos/{owner}/{repo}/pulls/$pr/reviews?per_page=100" \
      --jq '.[] | select(.user.login == env.ME)
        | if .state == "PENDING" then "PENDING:\(.id)" elif (.submitted_at // "") >= env.SINCE then "SENT:\(.id)" else empty end' 2>"$errors") || return 1
    for review in $reviews; do
      state=${review%:*} review=${review#*:}
      label=PENDING
      if [ "$state" = SENT ]; then
        label=INLINE
        answers+=$(gh api "repos/{owner}/{repo}/pulls/$pr/reviews/$review" \
          --jq "$theirs | select(.state != \"COMMENTED\" or (.body // \"\") != \"\") | \"REVIEW #$pr \(.state)\n\(.body)\"" 2>"$errors")$'\n' || return 1
      fi
      inline=$(gh api --paginate "repos/{owner}/{repo}/pulls/$pr/reviews/$review/comments?per_page=100" \
        --jq ".[] | $theirs | \"\(.id) \(\"$label \(.html_url) \(.path)\n\(.body)\" | @base64) \(.body | @base64)\"" 2>"$errors") || return 1
      while read -r id text body; do
        [ -n "$id" ] || continue
        hash=$(cksum <<<"$body")
        key="$id:${hash// /-}"
        grep -qxF -- "$key" <<<"$reported" && continue
        keys+=" $key"
        answers+=$(base64 -d <<<"$text")$'\n'
      done <<<"$inline"
    done
  done
  found=$(printf '%s\n' "$closed" "$comments" "$answers" | sed -e '/^$/d' -e '/^RECENT #/d' -e '/^MORE$/d')
}

failures=0
last_notice=""
while :; do
  if poll; then
    failures=0
    [ -z "$found$unsent" ] || break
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

if [ -n "$unsent" ]; then
  [ -z "$found" ] || printf '%s\n' "$found"
  exit
fi
printf '%s\n' "$found" "NEXT $next"
for key in $keys; do
  echo "${key%%:*} $next ${key#*:}"
done >>"$reported_file"
