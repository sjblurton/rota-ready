#!/usr/bin/env bash
# Usage: last-deployed-sha.sh <owner/repo>
# Prints the commit of the newest production deployment that succeeded, or nothing when there isn't one.
set -euo pipefail

while read -r id sha; do
  state=$(gh api "repos/$1/deployments/$id/statuses?per_page=1" --jq '.[0].state')
  if [ "$state" = success ]; then
    echo "$sha"
    exit 0
  fi
done < <(gh api "repos/$1/deployments?environment=production&per_page=30" --jq '.[] | "\(.id) \(.sha)"')
