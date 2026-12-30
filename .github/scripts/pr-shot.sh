#!/usr/bin/env bash
# Usage: pr-shot.sh <pr> <png|gif|jpg|webp>...
#   Commits the images into <pr>/ on the orphan pr-screenshots branch and pushes it, without
#   checking the branch out, then prints one Markdown image line per file, pinned to the commit.
#   Creates the branch with its README when the remote has none. Retries when another run pushed first.
set -euo pipefail

remote="${PR_SHOT_REMOTE:-origin}"
branch="pr-screenshots"
tracking="refs/pr-shot/$branch"
attempts=20

readme='# pr-screenshots

Screenshots that PR descriptions and review replies link to, one folder per PR number.
Written by `pnpm pr:shot`. This branch shares no history with `main`.

Never delete this branch: every image link in a merged PR points at a commit on it.
'

usage() {
  echo "Usage: pnpm pr:shot <pr> <png|gif|jpg|webp>..." >&2
  exit 2
}

[[ $# -ge 2 && "$1" =~ ^[0-9]+$ ]] || usage
pr="$1"
shift
for file in "$@"; do
  [[ -f "$file" && "${file,,}" =~ \.(png|gif|jpe?g|webp)$ ]] || { echo "pr-shot: $file is not a picture file (png, gif, jpg or webp)." >&2; exit 2; }
done

remote_url="$(git remote get-url "$remote")"
[[ "$remote_url" =~ [:/]([^/:]+/[^/]+)$ ]] || { echo "pr-shot: can't read owner/repo from $remote_url." >&2; exit 2; }
repo="${BASH_REMATCH[1]%.git}"

index="$(mktemp -u)"
trap 'rm -f -- "$index"' EXIT

blobs=()
for file in "$@"; do
  blobs+=("$(git hash-object -w -- "$file")")
done

commit_images() {
  local parent_args=() base=""
  local listed=0
  git ls-remote --exit-code --heads "$remote" "$branch" >/dev/null || listed=$?
  if [[ "$listed" -eq 0 ]]; then
    git fetch -q "$remote" "+refs/heads/$branch:$tracking"
    base="$(git rev-parse "$tracking")"
    parent_args=(-p "$base")
  elif [[ "$listed" -ne 2 ]]; then
    echo "pr-shot: can't reach $remote." >&2
    exit 1
  fi

  rm -f -- "$index"
  if [[ -n "$base" ]]; then
    GIT_INDEX_FILE="$index" git read-tree "$base"
  else
    local readme_blob
    readme_blob="$(printf '%s' "$readme" | git hash-object -w --stdin)"
    GIT_INDEX_FILE="$index" git update-index --add --cacheinfo "100644,$readme_blob,README.md"
  fi

  local i=0
  for file in "$@"; do
    GIT_INDEX_FILE="$index" git update-index --add --cacheinfo "100644,${blobs[$i]},$pr/$(basename -- "$file")"
    i=$((i + 1))
  done

  local tree
  tree="$(GIT_INDEX_FILE="$index" git write-tree)"
  git commit-tree "$tree" "${parent_args[@]}" -m "Screenshots for #$pr"
}

for ((attempt = 1; attempt <= attempts; attempt++)); do
  commit="$(commit_images "$@")"
  if push_error="$(git push -q "$remote" "$commit:refs/heads/$branch" 2>&1)"; then
    for file in "$@"; do
      name="$(basename -- "$file")"
      echo "![${name%.*}](https://raw.githubusercontent.com/$repo/$commit/$pr/$name)"
    done
    exit 0
  fi
  [[ "$push_error" == *"rejected"* ]] || { echo "$push_error" >&2; exit 1; }
  sleep "0.$((RANDOM % 9 + 1))"
done

echo "pr-shot: $attempts pushes to $remote/$branch lost to other pushes." >&2
exit 1
