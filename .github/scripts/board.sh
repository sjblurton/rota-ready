#!/usr/bin/env bash
# Usage: board.sh [<status>] | board.sh <issue> | board.sh add <issue>
#        board.sh set <issue> <Status|Theme> <value> | board.sh move <issue> [<issue to put it under>]
# Reads and edits project board 2. A line is "#<issue>, Status, Theme, title", tab-separated, in board order.
# Everything but `move` uses REST, which leaves the account's GraphQL limit alone. REST has no way to reorder.
set -euo pipefail

. "$(dirname -- "${BASH_SOURCE[0]}")/gh-limit.sh"

project=users/sjblurton/projectsV2/2
errors=$(mktemp)
trap 'rm -f -- "$errors"' EXIT

usage() {
  echo 'Usage: pnpm board [<status>] | <issue> | add <issue> | set <issue> <Status|Theme> <value> | move <issue> [<issue above it>]' >&2
  exit 64
}

api() {
  local resource=core
  [ "$1" = graphql ] && resource=graphql
  gh api "$@" 2>"$errors" || {
    limit_notice "$resource" "$errors" >&2 || cat "$errors" >&2
    return 1
  }
}

number() {
  [[ "$1" =~ ^[0-9]+$ ]] || usage
}

items() {
  local query=$1 fields ids
  fields=$(api "$project/fields") || return 1
  ids=$(jq -r '[.[] | select(.name == "Status" or .name == "Theme") | .id] | join(",")' <<<"$fields") || return 1
  api --paginate -X GET "$project/items" -f per_page=100 -f "fields=$ids" ${query:+-f "q=$query"} \
    --jq "${2:-.[]}"' |
      def field($name): first(.fields[] | select(.name == $name) | .value.name.raw // empty) // "-";
      "#\(.content.number)\t\(field("Status"))\t\(field("Theme"))\t\(.content.title)"'
}

# The search also matches other items that mention the number, so keep only the one with it.
only() {
  echo ".[] | select(.content.number == $1)"
}

item_of() {
  local found
  found=$(api --paginate "$project/items?per_page=100&q=$1" --jq "$(only "$1") | \"\(.id) \(.node_id)\"") || return 1
  [ -n "$found" ] || {
    echo "#$1 is not on the board. Add it with: pnpm board add $1" >&2
    return 1
  }
  echo "$found"
}

add() {
  if gh api --method POST "$project/items" -f type=Issue -f owner=sjblurton -f repo=rota-ready -F "number=$1" >/dev/null 2>"$errors"; then
    echo "Added #$1 to the board."
  elif grep -q 'Content already exists' "$errors"; then
    echo "#$1 is already on the board."
  else
    limit_notice core "$errors" >&2 || cat "$errors" >&2
    return 1
  fi
}

set_field() {
  local issue=$1 name=$2 value=$3 fields ids field option item
  fields=$(api "$project/fields")
  ids=$(jq -r --arg name "$name" --arg value "$value" \
    '.[] | select(.name == $name) | .id as $field | .options[]? | select(.name.raw == $value) | "\($field) \(.id)"' <<<"$fields")
  [ -n "$ids" ] || {
    echo "The board has no $name called \"$value\"." >&2
    return 64
  }
  read -r field option <<<"$ids"
  item=$(item_of "$issue")
  jq -n --argjson field "$field" --arg option "$option" '{fields: [{id: $field, value: $option}]}' |
    api --method PATCH "$project/items/${item% *}" --input - >/dev/null
  echo "#$issue $name: $value"
}

move() {
  local issue=$1 above=${2:-} item above_item project_id after=()
  item=$(item_of "$issue")
  if [ -n "$above" ]; then
    above_item=$(item_of "$above")
    after=(-f "after=${above_item#* }")
  fi
  project_id=$(api "$project" --jq .node_id)
  api graphql -f "project=$project_id" -f "item=${item#* }" "${after[@]}" -f query='
    mutation($project: ID!, $item: ID!, $after: ID) {
      updateProjectV2ItemPosition(input: {projectId: $project, itemId: $item, afterId: $after}) { clientMutationId }
    }' >/dev/null
  if [ -n "$above" ]; then
    echo "Moved #$issue under #$above."
  else
    echo "Moved #$issue to the top."
  fi
}

case "${1:-}" in
  '')
    [ $# -eq 0 ] || usage
    items ''
    ;;
  Backlog | Todo | 'In Progress' | 'In Review' | Done)
    [ $# -eq 1 ] || usage
    items "status:\"$1\""
    ;;
  add)
    [ $# -eq 2 ] || usage
    number "$2"
    add "$2"
    ;;
  set)
    [ $# -eq 4 ] || usage
    number "$2"
    set_field "$2" "$3" "$4"
    ;;
  move)
    [ $# -eq 2 ] || [ $# -eq 3 ] || usage
    number "$2"
    [ $# -eq 2 ] || number "$3"
    move "$2" "${3:-}"
    ;;
  *)
    [ $# -eq 1 ] || usage
    number "$1"
    line=$(items "$1" "$(only "$1")")
    [ -n "$line" ] || {
      echo "#$1 is not on the board. Add it with: pnpm board add $1" >&2
      exit 1
    }
    echo "$line"
    ;;
esac
