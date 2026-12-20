#!/usr/bin/env bash
set -euo pipefail

root=${1:?usage: journey-coverage-shards.sh <downloaded raw coverage dir>}

markers=$(find "$root" -name shard.txt 2>/dev/null | sort || true)
if [ -z "$markers" ]; then
  echo "::warning::No shard wrote journey coverage, so there is no journey coverage report" >&2
  exit 1
fi

expected=$(awk '{print $2}' $markers | sort -u | head -n 1)
found=$(echo "$markers" | wc -l)
if [ "$found" -ne "$expected" ]; then
  echo "::warning::Only $found of $expected journey shards wrote coverage, so there is no journey coverage report" >&2
  exit 1
fi

for marker in $markers; do
  dirname "$marker"
done
