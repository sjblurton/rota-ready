#!/usr/bin/env bash
# Usage: deploy-gate.sh <docs-only> <deploy job result>
# On main, passes when the production deploy succeeded, or when a docs-only change skipped it.
# Fails when code changed but the deploy didn't run, so a skipped deploy can't hide behind a green run.
set -euo pipefail

docs_only=$1
deploy=$2
echo "Docs only: ${docs_only:-unknown}. Deploy: ${deploy:-unknown}"
[ "$deploy" = success ] && exit 0
[ "$docs_only" = true ] && [ "$deploy" = skipped ] && exit 0
echo "::error::Code changed on main but the production deploy ended '$deploy'"
exit 1
