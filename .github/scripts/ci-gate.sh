#!/usr/bin/env bash
# Usage: ci-gate.sh <docs-only> <job result>...
# Passes when every job succeeded, or, for a docs-only change, when every job succeeded or was skipped.
set -euo pipefail

docs_only=$1
shift
echo "Docs only: ${docs_only:-unknown}. Check jobs: $*"
for result in "$@"; do
  [ "$result" = success ] && continue
  [ "$docs_only" = true ] && [ "$result" = skipped ] && continue
  echo "::error::A check job ended '$result'"
  exit 1
done

