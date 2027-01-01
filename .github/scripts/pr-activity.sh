#!/usr/bin/env bash
# Usage: pr-activity.sh <since, such as 2026-12-21T16:56:00Z>
#        pr-activity.sh --unsent   prints every PENDING line comment at once, reported before or not, and exits.
# Waits until, at or after <since>, a PR is merged or closed, or the person signed in to gh leaves a comment or a review,
# or until they have saved a line comment in a review they have not sent (PENDING), then prints what happened.
# A merged PR that changed a skill is followed by the files, so a running session knows to read them again.
# The last line, "NEXT <time>", is the <since> for the next run, so nothing falls between two runs.
# Line comments are noted in <git common dir>/pr-activity-reported, so sending the review does not print them again.
# An edit to its text prints it again, as does a <since> earlier than the NEXT of the run that printed it.
# Skips comments whose first line is only "*Written by Claude Code.*", quoted or not. A quote reply to one still counts.
# Exits 2 when GitHub can't be read ten times in a row. A rate limit doesn't count: it names the limit and waits it out.
# It reads GitHub over REST, except for pending reviews, which one GraphQL query reads for 50 PRs at once.
# A watch that can't read those says so once, reports the rest and tries again at the next look. --unsent fails instead.
set -euo pipefail

. "$(dirname -- "${BASH_SOURCE[0]}")/gh-limit.sh"

interval="${PR_ACTIVITY_INTERVAL:-60}"
max_failures=10

[[ $# -eq 1 && "$1" =~ ^(--unsent|[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z)$ ]] || {
  echo "Usage: pnpm pr:activity <since, such as 2026-12-21T16:56:00Z, or --unsent>" >&2
  exit 64
}

export SINCE="$1"
errors=$(mktemp)
trap 'rm -f -- "$errors"' EXIT

reported_file="$(git rev-parse --git-common-dir)/pr-activity-reported"
touch "$reported_file"
unsent=""
reported=""
# The watcher reads one page of closed PRs, and --unsent reads on until they are a week old.
closed_until=9999
if [ "$1" = --unsent ]; then
  unsent=yes
  closed_until=$(date -u -d '7 days ago' +%Y-%m-%dT%H:%M:%SZ)
else
  reported=$(awk '$2 <= ENVIRON["SINCE"] { last[$1] = $3 } END { for (id in last) print id ":" last[id] }' "$reported_file")
fi

written_by_claude='^(> )?\\*Written by Claude Code\\.\\*[ \\t]*\\r?(\\n[ \\t]*\\r?\\n|\\n?$)'
theirs="select(.user.login == env.ME) | select((.body // \"\") | test(\"$written_by_claude\") | not)"

# line_comment <label>: the jq for one line per comment, holding its id, then what to print and its text in base64.
line_comment() {
  echo "$theirs | \"\\(.id) \\(\"$1 \\(.html_url) \\(.path)\\n\\(.body)\" | @base64) \\(.body | @base64)\""
}

# Adds those of line_comment's lines that were not reported before to poll's answers and keys.
add_comments() {
  local id text body hash key
  while read -r id text body; do
    [ -n "$id" ] || continue
    hash=$(cksum <<<"$body")
    key="$id:${hash// /-}"
    grep -qxF -- "$key" <<<"$reported" && continue
    keys+=" $key"
    answers+=$(base64 -d <<<"$text")$'\n'
  done <<<"$1"
}

# add_pending <states> <until>: reads pages of PRs, newest update first, until a page ends before <until>.
# GitHub shows a pending review only to its author, and allows one for each PR.
add_pending() {
  local query page cursor=null
  query="query(\$owner: String!, \$name: String!, \$cursor: String) { repository(owner: \$owner, name: \$name) {
    pullRequests(states: $1, first: 50, after: \$cursor, orderBy: {field: UPDATED_AT, direction: DESC}) {
      pageInfo { hasNextPage endCursor }
      nodes { number updatedAt reviews(first: 1, states: PENDING) { nodes { comments(first: 100) {
        pageInfo { hasNextPage }
        nodes { id: fullDatabaseId html_url: url path body user: author { login } } } } } } } } }"
  while :; do
    page=$(UNTIL=$2 gh api graphql -F owner='{owner}' -F name='{repo}' -F cursor="$cursor" -f query="$query" --jq ".data.repository.pullRequests
      | (.nodes[] | .number as \$pr | .reviews.nodes[].comments
        | (.nodes[] | $(line_comment PENDING)),
          (if .pageInfo.hasNextPage then \"more-\\(\$pr) \\(\"PENDING #\\(\$pr) has more than 100 unsent comments. Only the first 100 are read.\" | @base64) -\" else empty end)),
      (if .pageInfo.hasNextPage and .nodes[-1].updatedAt >= env.UNTIL then \"MORE \\(.pageInfo.endCursor)\" else empty end)" 2>"$errors") || return 1
    add_comments "$(sed '/^MORE /d' <<<"$page")"
    cursor=$(sed -n 's/^MORE //p' <<<"$page")
    [ -n "$cursor" ] || break
  done
}

# Everything but pending reviews.
add_sent() {
  local open pr reviews review inline
  open=$(gh api --paginate 'repos/{owner}/{repo}/pulls?state=open&per_page=100' --jq '.[].number' 2>"$errors") || return 1
  closed=$(gh api 'repos/{owner}/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=50' \
    --jq '.[] | select(.closed_at >= env.SINCE) | "\(if .merged_at then "MERGED" else "CLOSED" end) #\(.number) \(.title)"' 2>"$errors") || return 1
  for pr in $(sed -nE 's/^MERGED #([0-9]+) .*/\1/p' <<<"$closed"); do
    skills=$(gh api --paginate "repos/{owner}/{repo}/pulls/$pr/files?per_page=100" \
      --jq '.[].filename | select(startswith(".claude/skills/"))' 2>"$errors") || return 1
    [ -z "$skills" ] || closed+=$'\n'"#$pr changed skills, so read again from origin/main any you are using: ${skills//$'\n'/ }"
  done
  comments=$(gh api --paginate "repos/{owner}/{repo}/issues/comments?since=$SINCE&per_page=100" \
    --jq ".[] | select(.created_at >= env.SINCE) | $theirs | \"COMMENT \(.html_url)\n\(.body)\"" 2>"$errors") || return 1
  for pr in $(printf '%s\n' "$open" "$(sed -nE 's/^(MERGED|CLOSED) #([0-9]+) .*/\2/p' <<<"$closed")" | sort -nu); do
    reviews=$(gh api --paginate "repos/{owner}/{repo}/pulls/$pr/reviews?per_page=100" \
      --jq '.[] | select(.user.login == env.ME and (.submitted_at // "") >= env.SINCE) | .id' 2>"$errors") || return 1
    for review in $reviews; do
      answers+=$(gh api "repos/{owner}/{repo}/pulls/$pr/reviews/$review" \
        --jq "$theirs | select(.state != \"COMMENTED\" or (.body // \"\") != \"\") | \"REVIEW #$pr \(.state)\n\(.body)\"" 2>"$errors")$'\n' || return 1
      inline=$(gh api --paginate "repos/{owner}/{repo}/pulls/$pr/reviews/$review/comments?per_page=100" \
        --jq ".[] | $(line_comment INLINE)" 2>"$errors") || return 1
      add_comments "$inline"
    done
  done
}

read_pending() {
  add_pending '[OPEN]' '' && add_pending '[CLOSED, MERGED]' "$closed_until"
}

poll() {
  local closed="" comments="" answers=""
  keys=""
  next=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  ME=$(gh api user --jq .login 2>"$errors") || return 1
  export ME
  if [ -z "$unsent" ]; then
    add_sent || return 1
  fi
  if [ -n "$unsent" ]; then
    read_pending || return 1
  elif read_pending; then
    warned=""
  elif [ -z "$warned" ]; then
    echo "Could not read unsent comments, so they are left out for now: $(head -n1 "$errors")" >&2
    warned=yes
  fi
  found=$(printf '%s\n' "$closed" "$comments" "$answers" | sed '/^$/d')
}

failures=0
last_notice=""
warned=""
limited=core
[ -z "$unsent" ] || limited=graphql
while :; do
  if poll; then
    failures=0
    [ -z "$found$unsent" ] || break
  elif notice=$(limit_notice "$limited" "$errors"); then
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
