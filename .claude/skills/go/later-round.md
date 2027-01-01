# A later round

A review's first run reads the whole PR. Every run after it reads only what changed since.

## Asking for one

Give the reviewer, after the PR number, `since commit <sha>` and then its last findings, copied, because it starts fresh. `<sha>` is the commit its last report says it covered up to; for `code-review`, the PR's head when you launched it.

`code-review` isn't ours, so say it in words: `low <n> Second round: review only the changes since commit <sha>. Check these findings are fixed, and open other code only to check a finding: <findings>`, then the criteria line `go` gives.

The `gh pr ready` hook takes `<sha>` from the words you gave, not from what the reviewer read, so take it from where the first paragraph here says. It counts a later round only after a full run in the same session.

On a PR that needs care the last run is a full one: leave `since` out.

## Running one

Your usual steps, with two changes:

- In place of the PR's diff, read `git log -p --remerge-diff <headRefOid> ^<sha> ^<baseRefOid>`, with your usual paths after `--`. It shows what the PR's own commits changed since, a merge's hand edits included.
- Check that each finding you were given is fixed, and report any that isn't. Open other code only to check a finding.
