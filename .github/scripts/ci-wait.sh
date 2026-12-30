#!/usr/bin/env bash
# Usage: ci-wait.sh <pr> | ci-wait.sh --main
# Waits for CI on a PR's head commit, or on main's latest commit, then prints every check and exits non-zero if any failed.
# It waits through "no checks reported" and a run GitHub creates late, and follows the head if a new commit lands.
# Only a run of ci.yml counts as CI. Another workflow's failed check still fails a PR, but its pass never stands in for CI.
# Exits 1 when CI failed, 2 when no run starts within 10 minutes of the head commit, and 3 when CI is still running after 90.
# It reads GitHub over REST only, so it keeps working when the account's GraphQL limit is used up.
# gh's stderr is kept out of the output, along with its "gh event listen" hint.
set -euo pipefail

. "$(dirname -- "${BASH_SOURCE[0]}")/gh-limit.sh"

interval="${CI_WAIT_INTERVAL:-20}"
no_run_limit="${CI_WAIT_NO_RUN_LIMIT:-600}"
timeout=5400
ci_workflow=.github/workflows/ci.yml

usage() {
  echo "Usage: pnpm ci:wait <pr> | pnpm ci:wait --main" >&2
  exit 64
}

errors=$(mktemp)
trap 'rm -f -- "$errors"' EXIT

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

print_main_result() {
  echo "Runs on main ($sha):"
  jq -r '"  \(.workflowName): \(.conclusion) \(.url)",
    (.jobs | sort_by(.name)[] | "    \(.conclusion // .status) \(.name)"),
    "  Deploy jobs:",
    (.jobs[] | select(.name | test("deploy"; "i")) | "    \(.conclusion // .status) \(.name)")' <<<"$1"
  if jq -es 'any(.conclusion != "success")' <<<"$1" >/dev/null; then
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
