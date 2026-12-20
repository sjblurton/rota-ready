#!/usr/bin/env bash
set -euo pipefail

repository=${1:?usage: fetch-main-journey-coverage.sh <owner/repo> <download dir>}
directory=${2:?usage: fetch-main-journey-coverage.sh <owner/repo> <download dir>}

runs=$(gh api "repos/$repository/actions/workflows/journey-coverage.yml/runs?event=push&branch=main&status=success&per_page=10" \
  --jq ".workflow_runs[] | select(.head_repository.full_name == \"$repository\") | .id")

for run in $runs; do
  saved=$(gh api "repos/$repository/actions/runs/$run/artifacts?name=journey-coverage-main" \
    --jq '[.artifacts[] | select(.expired == false)] | length')
  if [ "$saved" -gt 0 ]; then
    gh run download "$run" --repo "$repository" --name journey-coverage-main --dir "$directory"
    exit 0
  fi
done

echo "::notice::main has no journey coverage to compare with" >&2
