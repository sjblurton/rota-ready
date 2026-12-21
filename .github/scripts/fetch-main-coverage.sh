#!/usr/bin/env bash
set -euo pipefail

usage="usage: fetch-main-coverage.sh <owner/repo> <workflow file> <artifact name> <download dir>"
repository=${1:?$usage}
workflow=${2:?$usage}
artifact=${3:?$usage}
directory=${4:?$usage}

runs=$(gh api "repos/$repository/actions/workflows/$workflow/runs?event=push&branch=main&status=success&per_page=10" \
  --jq ".workflow_runs[] | select(.head_repository.full_name == \"$repository\") | .id")

for run in $runs; do
  saved=$(gh api "repos/$repository/actions/runs/$run/artifacts?name=$artifact" \
    --jq '[.artifacts[] | select(.expired == false)] | length')
  if [ "$saved" -gt 0 ]; then
    gh run download "$run" --repo "$repository" --name "$artifact" --dir "$directory"
    exit 0
  fi
done

echo "::notice::main has no $artifact to compare with" >&2
