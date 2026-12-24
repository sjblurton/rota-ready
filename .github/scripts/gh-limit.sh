# Sourced by the scripts that call GitHub.
# limit_notice <core|graphql> <file holding gh's stderr>: when GitHub refused a request for a rate limit,
# prints which limit and when it resets. Returns 1 for any other error.
# The time comes from the response headers, because `gh api rate_limit` disagrees with them for GraphQL.
limit_notice() {
  local errors=$2 name=REST probe=('repos/{owner}/{repo}') headers remaining reset
  grep -qi 'rate limit' "$errors" || return 1
  if grep -qi 'secondary rate limit' "$errors"; then
    echo "GitHub's secondary rate limit refused the request. It gives no reset time, so wait a few minutes."
    return
  fi
  if [ "$1" = graphql ]; then
    name=GraphQL
    probe=(graphql -f 'query={rateLimit{resetAt}}')
  fi
  headers=$(gh api -i "${probe[@]}" 2>/dev/null | tr -d '\r') || true
  remaining=$(sed -n 's/^x-ratelimit-remaining: //Ip' <<<"$headers")
  reset=$(sed -n 's/^x-ratelimit-reset: //Ip' <<<"$headers")
  if [ "$remaining" = 0 ] && [ -n "$reset" ]; then
    echo "GitHub's $name rate limit is used up; it resets at $(date -u -d "@$reset" +%H:%M) UTC."
  else
    echo "GitHub's $name rate limit refused the request: $(head -n1 "$errors")"
  fi
}
