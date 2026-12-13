#!/usr/bin/env bash
# Usage: ci-wait.sh <pr> | ci-wait.sh --main
# Waits for CI on a PR's head commit, or on main's latest commit, then prints every check and exits non-zero if any failed.
# It waits through "no checks reported" and a run GitHub creates late, and follows the head if a new commit lands.
# Exits 1 when CI failed, 2 when no run starts within 10 minutes of the head commit, and 3 when CI is still running after 90.
# gh's stderr is dropped, so its "gh event listen" hint stays out of the output.
set -euo pipefail

interval=20
no_run_limit=600
timeout=5400

usage() {
  echo "Usage: pnpm ci:wait <pr> | pnpm ci:wait --main" >&2
  exit 64
}

quiet_gh() {
  gh "$@" 2>/dev/null
}

head_sha() {
  if [ "$target" = main ]; then
    quiet_gh api 'repos/{owner}/{repo}/commits/main' --jq .sha
  else
    quiet_gh pr view "$target" --json headRefOid --jq .headRefOid
  fi
}

runs_for() {
  local branch_filter=()
  [ "$target" = main ] && branch_filter=(--branch main)
  quiet_gh run list --commit "$1" "${branch_filter[@]}" --json databaseId,status,conclusion,workflowName \
    --jq '.[] | "\(.databaseId) \(.status) \(.conclusion) \(.workflowName)"' || true
}

pr_checks() {
  quiet_gh pr checks "$target" --json bucket,state,name --jq '.[] | "\(.bucket)\t\(.state)\t\(.name)"' || true
}

print_pr_result() {
  local checks=$1
  echo "Checks on PR #$target ($sha):"
  printf '%s\n' "$checks" | sort | awk -F'\t' '{ printf "  %-9s %s\n", $2, $3 }'
  if printf '%s\n' "$checks" | cut -f1 | grep -qxE 'fail|cancel'; then
    echo "CI failed."
    return 1
  fi
  echo "CI passed."
}

print_main_result() {
  local run_ids=$1 failed=0 id run
  echo "Runs on main ($sha):"
  for id in $run_ids; do
    run=$(quiet_gh run view "$id" --json workflowName,conclusion,url,jobs)
    jq -r '"  \(.workflowName): \(.conclusion) \(.url)",
      (.jobs | sort_by(.name)[] | "    \(.conclusion // .status) \(.name)"),
      "  Deploy jobs:",
      (.jobs[] | select(.name | test("deploy"; "i")) | "    \(.conclusion // .status) \(.name)")' <<<"$run"
    [ "$(jq -r .conclusion <<<"$run")" = success ] || failed=1
  done
  if [ "$failed" = 1 ]; then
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
  current=$(head_sha) || current=""
  if [ -z "$current" ]; then
    status="Could not read the head commit of $target from GitHub; retrying."
  elif [ "$current" != "$sha" ]; then
    [ -n "$sha" ] && echo "New head commit $current; waiting for its run."
    sha=$current
    waiting_since=$SECONDS
  fi

  runs=""
  [ -n "$current" ] && runs=$(runs_for "$sha")
  if [ -z "$current" ]; then
    :
  elif [ -z "$runs" ]; then
    status="No run on $sha yet."
    if ((SECONDS - waiting_since >= no_run_limit)); then
      if [ "$target" = main ]; then
        echo "No CI run started on main's $sha in ${no_run_limit}s." >&2
      else
        echo "No CI run started on $sha in ${no_run_limit}s. Push an empty commit to start one." >&2
      fi
      exit 2
    fi
  elif grep -qv ' completed ' <<<"$runs"; then
    status="Run in progress on $sha."
  elif [ "$target" = main ]; then
    print_main_result "$(cut -d' ' -f1 <<<"$runs")"
    exit
  else
    checks=$(pr_checks)
    if [ -z "$checks" ]; then
      status="Run finished on $sha; waiting for its checks to report."
    elif cut -f1 <<<"$checks" | grep -qx pending; then
      status="Checks still pending on $sha."
    elif [ "$(head_sha)" != "$sha" ]; then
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
