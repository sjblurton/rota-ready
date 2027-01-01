# A later round

A review's first run reads the whole PR. Every run after it reads only what changed since, but on a PR that needs care the last run is a full one.

## Asking for one

Give the reviewer, after the PR number, `since commit <sha>` and then its last findings, copied, because it starts fresh. `<sha>` is the commit its last report says it covered up to; for `code-review`, the PR's head when you launched it.

`code-review` isn't ours, so say it in words: `low <n> Second round: review only the changes since commit <sha>. Check these findings are fixed, and open other code only to check a finding: <findings>`, then the criteria line `go` gives.

The `gh pr ready` hook reads `since commit <sha>` in the words you gave, not what the reviewer read. It counts the round only after a full run, with nothing the reviewer rereads changed between the commit the last counted run saw and `<sha>`. On a PR that needs care it counts no later round, so the last look is a full run: leave `since` out.

## Running one

Your usual steps, with two changes:

- In place of the PR's diff, read `git log -p --remerge-diff <headRefOid> ^<sha> ^<baseRefOid>`, with your usual paths after `--`. It shows what the PR's own commits changed since, a merge's hand edits included.
- Check that each finding you were given is fixed, and report any that isn't. Open other code only to check a finding.
