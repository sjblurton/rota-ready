#!/usr/bin/env bash
set -euo pipefail

repository=${1:?usage: fetch-main-journey-coverage.sh <owner/repo> <download dir>}
directory=${2:?usage: fetch-main-journey-coverage.sh <owner/repo> <download dir>}

run=$(gh api "repos/$repository/actions/artifacts?name=journey-coverage-main&per_page=30" \
  --jq '[.artifacts[] | select(.expired == false and .workflow_run.head_branch == "main")][0].workflow_run.id // empty')

if [ -z "$run" ]; then
  echo "::notice::main has no journey coverage to compare with" >&2
  exit 0
fi

gh run download "$run" --repo "$repository" --name journey-coverage-main --dir "$directory"
