#!/usr/bin/env bash
# Usage: ci-wait.sh <pr> | ci-wait.sh --main
# Waits for CI on a PR's head commit, or on main's latest commit, then prints every check and exits non-zero if any failed.
# It waits through "no checks reported" and a run GitHub creates late, and follows the head if a new commit lands.
# Only a run of ci.yml counts as CI. Another workflow's failed check still fails a PR, but its pass never stands in for CI.
# Exits 1 when CI failed, 2 when no run starts within 10 minutes of the head commit, and 3 when CI is still running after 90.
# It reads GitHub over REST only, so it keeps working when the account's GraphQL limit is used up.
# gh's stderr is kept out of the output, along with its "gh event listen" hint.
# A failure on main also says how often each failed job has failed there in the last 7 days.
set -euo pipefail

. "$(dirname -- "${BASH_SOURCE[0]}")/gh-limit.sh"

interval="${CI_WAIT_INTERVAL:-20}"
no_run_limit="${CI_WAIT_NO_RUN_LIMIT:-600}"
timeout=5400
ci_workflow=.github/workflows/ci.yml
history_limit="${CI_WAIT_HISTORY_LIMIT:-20}"
failed_conclusions='"failure", "timed_out"'

usage() {
  echo "Usage: pnpm ci:wait <pr> | pnpm ci:wait --main" >&2
  exit 64
}

errors=$(mktemp)
history=$(mktemp -d)
trap 'rm -rf -- "$errors" "$history"' EXIT

quiet_gh() {
  gh "$@" 2>"$errors"
}

unread() {
  limit_notice core "$errors" || echo "Could not read $1 from GitHub; retrying."
}

head_sha() {
  if [ "$target" = main ]; then
    quiet_gh api 'repos/{owner}/{repo}/commits/main' --jq .sha
  else
    quiet_gh api "repos/{owner}/{repo}/pulls/$target" --jq .head.sha
  fi
}

runs_for() {
  local branch_filter="" workflow_filter=""
  if [ "$target" = main ]; then
    branch_filter="&branch=main"
    workflow_filter="| select(.path == \"$ci_workflow\")"
  fi
  quiet_gh api --paginate "repos/{owner}/{repo}/actions/runs?head_sha=$1$branch_filter&per_page=100" \
    --jq ".workflow_runs[] $workflow_filter"' | [.id, .status, .check_suite_id, "\(.workflow_id)/\(.event)", .name, .path] | @tsv'
}

has_ci_run() {
  cut -f6 <<<"$runs" | grep -qxF "$ci_workflow"
}

# Prints "bucket, state, name" for each check run and commit status, as `gh pr checks` does:
# a re-run of a workflow on the same commit replaces its earlier checks.
# A fourth column says "ci" for a check of ci.yml's.
pr_checks() {
  local found
  found=$(quiet_gh api --paginate "repos/{owner}/{repo}/commits/$sha/check-runs?per_page=100" \
    --jq '.check_runs[] | {name, suite: .check_suite.id, at: .started_at, state: (if .status == "completed" then .conclusion else .status end)}') || return 1
  found+=$'\n'$(quiet_gh api --paginate "repos/{owner}/{repo}/commits/$sha/status?per_page=100" \
    --jq '.statuses[] | {name: .context, state}') || return 1
  jq -rs --arg runs "$runs" --arg ci "$ci_workflow" '
    ($runs | split("\n") | map(split("\t"))) as $rows
    | ($rows | map({key: .[2], value: .[3]}) | from_entries) as $workflows
    | ($rows | map(select(.[5] == $ci) | .[2])) as $ci_suites
    | group_by([.name, $workflows[.suite | tostring] // .suite])
    | map(max_by(.at))
    | .[]
    | (.state | ascii_upcase) as $state
    | ({SUCCESS: "pass", SKIPPED: "skipping", NEUTRAL: "skipping", CANCELLED: "cancel",
        ERROR: "fail", FAILURE: "fail", TIMED_OUT: "fail", ACTION_REQUIRED: "fail"}[$state] // "pending") as $bucket
    | "\($bucket)\t\($state)\t\(.name)\t\(if (.suite | tostring) | IN($ci_suites[]) then "ci" else "" end)"' <<<"$found"
}

print_checks() {
  echo "Checks on PR #$target ($sha):"
  printf '%s\n' "$1" | sort | awk -F'\t' '{ printf "  %-9s %s\n", $2, $3 }'
}

print_pr_result() {
  local checks=$1
  print_checks "$checks"
  if printf '%s\n' "$checks" | cut -f1 | grep -qxE 'fail|cancel'; then
    echo "CI failed."
    return 1
  fi
  echo "CI passed."
}

view_runs() {
  local id
  for id in $1; do
    quiet_gh run view "$id" --json workflowName,conclusion,url,jobs || return 1
  done
}

# Writes one JSON file of failed jobs for each run on main that failed, or was run again, in the last 7 days.
read_failed_jobs() {
  local since ids
  since=$(date -u -d '7 days ago' +%Y-%m-%dT%H:%M:%SZ)
  ids=$(timeout "$history_limit" gh api --paginate \
    "repos/{owner}/{repo}/actions/workflows/ci.yml/runs?branch=main&event=push&status=completed&created=>=$since&per_page=100" \
    --jq ".workflow_runs[] | select((.conclusion | IN($failed_conclusions)) or .run_attempt > 1) | .id" 2>"$errors") || return 1
  # shellcheck disable=SC2016
  xargs -r -P 8 -I{} timeout "$history_limit" sh -c \
    'gh api --paginate "repos/{owner}/{repo}/actions/runs/$1/jobs?filter=all&per_page=100" --jq "$2" >"$3/$1"' \
    sh {} ".jobs[] | select(.conclusion | IN($failed_conclusions))" "$history" <<<"$ids" 2>"$errors"
}

print_failure_counts() {
  local names
  names=$(jq -s "[.[].jobs[] | select(.conclusion | IN($failed_conclusions)) | .name] | unique" <<<"$1")
  [ "$names" != "[]" ] || return 0
  if ! read_failed_jobs; then
    limit_notice core "$errors" || true
    echo "Could not read how often these jobs have failed on main."
    return 0
  fi
  echo "How often each failed job has failed on main:"
  find "$history" -type f -exec cat {} + | jq -rs --argjson names "$names" --arg current "$(cut -f1 <<<"$runs")" '
    def ordinal: "\(.)\(if . % 100 | IN(11, 12, 13) then "th" else {"1": "st", "2": "nd", "3": "rd"}[. % 10 | tostring] // "th" end)";
    ($current | split("\n") | map(tonumber)) as $ids
    # Running one job again copies the other failures into the new attempt, with the same start time.
    | (group_by([.run_id, .name, .started_at]) | map(max_by(.run_attempt))) as $failures
    | (reduce $failures[] as $job ({}; .[$job.run_id | tostring] |= ([., $job.run_attempt] | max))) as $latest
    | $names[] as $name
    | ($failures
        | map(select(.name == $name and ((.run_id | IN($ids[])) and .run_attempt == $latest[.run_id | tostring] | not)))
        | sort_by(.completed_at) | reverse) as $earlier
    | "  \($name): \($earlier | length + 1 | ordinal) failure in 7 days",
      ($earlier[] | "    \(.completed_at[0:16] | sub("T"; " ")) UTC  \(.head_sha[0:9])")'
}

print_main_result() {
  echo "Runs on main ($sha):"
  jq -r '"  \(.workflowName): \(.conclusion) \(.url)",
    (.jobs | sort_by(.name)[] | "    \(.conclusion // .status) \(.name)"),
    "  Deploy jobs:",
    (.jobs[] | select(.name | test("deploy"; "i")) | "    \(.conclusion // .status) \(.name)")' <<<"$1"
  if jq -es 'any(.conclusion != "success")' <<<"$1" >/dev/null; then
    print_failure_counts "$1"
    echo "CI failed on main."
    return 1
  fi
  echo "CI passed on main."
}

[ $# -eq 1 ] || usage
case $1 in
  --main) target=main ;;
  '' | *[!0-9]*) usage ;;
  *) target=$1 ;;
esac

started=$SECONDS
waiting_since=$SECONDS
sha=""
last_status=""
while :; do
  if ! current=$(head_sha) || [ -z "$current" ]; then
    status=$(unread "the head commit of $target")
  else
    if [ "$current" != "$sha" ]; then
      [ -n "$sha" ] && echo "New head commit $current; waiting for its run."
      sha=$current
      waiting_since=$SECONDS
    fi
    if ! runs=$(runs_for "$sha"); then
      status=$(unread "the runs on $sha")
    elif [ -z "$runs" ] || { [ "$target" != main ] && ! has_ci_run; }; then
      status="No CI run on $sha yet."
      if ((SECONDS - waiting_since >= no_run_limit)); then
        if [ "$target" = main ]; then
          echo "No CI run started on main's $sha in ${no_run_limit}s." >&2
        else
          if [ -n "$runs" ] && checks=$(pr_checks) && [ -n "$checks" ]; then
            print_checks "$checks"
          fi
          echo "No CI run started on $sha in ${no_run_limit}s. Push an empty commit to start one." >&2
        fi
        exit 2
      fi
    elif cut -f2 <<<"$runs" | grep -qvx completed; then
      status="Run in progress on $sha."
    elif [ "$target" = main ]; then
      if viewed=$(view_runs "$(cut -f1 <<<"$runs")"); then
        print_main_result "$viewed"
        exit
      fi
      status=$(unread "the runs on $sha")
    elif ! checks=$(pr_checks); then
      status=$(unread "the checks on $sha")
    elif ! cut -f4 <<<"$checks" | grep -qx ci; then
      status="Run finished on $sha; waiting for its checks to report."
    elif cut -f1 <<<"$checks" | grep -qx pending; then
      status="Checks still pending on $sha."
    elif ! latest=$(head_sha); then
      status=$(unread "the head commit of $target")
    elif [ "$latest" != "$sha" ]; then
      status="The head moved while reading checks; waiting again."
    else
      print_pr_result "$checks"
      exit
    fi
  fi

  if [ "$status" != "$last_status" ]; then
    echo "$status"
    last_status=$status
  fi
  if ((SECONDS - started >= timeout)); then
    echo "Gave up after ${timeout}s; CI is still running on $sha." >&2
    exit 3
  fi
  sleep "$interval"
done
