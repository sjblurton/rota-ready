// Lists the commits that changed, after a PR's review began, files that review reads, for guard-pr-review.mjs.
// The hook calls it before `gh pr ready`, so you don't run it yourself.
// The review names the commit it saw, or GitHub's list of pushes says it, and git says what changed since.
// `runs` is a full run, then any later rounds. A later round read only what came after its `since`, so it moves the
// reviewed commit on only when nothing the review reads changed between the two.
import { spawnSync } from 'node:child_process';

const pushesOfBranch = 'repos/{owner}/{repo}/activity?per_page=100&ref=refs/heads/';

function read({ program, programArguments, directory }) {
  const { status, stdout, stderr, error } = spawnSync(program, programArguments, {
    cwd: directory,
    encoding: 'utf8',
    timeout: 30_000,
  });
  if (status !== 0) {
    throw new Error(`\`${program} ${programArguments.join(' ')}\` failed: ${(error?.message ?? stderr).trim()}`);
  }
  return stdout;
}

function reviewedCommit({ branch, reviewStartedAt, directory }) {
  const programArguments = ['api', `${pushesOfBranch}${branch}`];
  const pushes = JSON.parse(read({ program: 'gh', programArguments, directory }));
  const seen = pushes.find(({ timestamp }) => Date.parse(timestamp) <= Date.parse(reviewStartedAt));
  if (!seen) {
    throw new Error(`GitHub lists no push to ${branch} from before the review began.`);
  }
  return seen.after;
}

function isStillOnBranch({ commit, head, directory }) {
  return spawnSync('git', ['merge-base', '--is-ancestor', commit, head], { cwd: directory }).status === 0;
}

export function commitsSinceReview({ pullRequest, runs, directory, rereads }) {
  const git = (...programArguments) => read({ program: 'git', programArguments, directory });
  const viewArguments = ['pr', 'view', pullRequest, '--json', 'headRefName,headRefOid'];
  const { headRefName, headRefOid } = JSON.parse(read({ program: 'gh', programArguments: viewArguments, directory }));
  const seenBy = ({ seenCommit, startedAt }) =>
    seenCommit ?? reviewedCommit({ branch: headRefName, reviewStartedAt: startedAt, directory });
  const [fullRun, ...laterRounds] = runs;
  let reviewed = seenBy(fullRun);
  if (reviewed === headRefOid) {
    return { commits: [] };
  }
  git('fetch', '-q', 'origin', 'main', `refs/pull/${pullRequest}/head`);
  const { seenCommit } = fullRun;
  if (seenCommit && !git('rev-list', headRefOid, '^origin/main').split('\n').includes(seenCommit)) {
    return { foreignCommit: seenCommit, commits: [] };
  }
  if (!isStillOnBranch({ commit: reviewed, head: headRefOid, directory })) {
    return { droppedCommit: reviewed, commits: [] };
  }
  // `--remerge-diff` lists only what a merge commit changed by hand, so a clean merge of `main` lists no files.
  const changed = ({ from, to }) => {
    const log = git(
      'log',
      '--format=%x00%h %s',
      '--name-only',
      '--no-renames',
      '--remerge-diff',
      to,
      `^${from}`,
      '^origin/main',
    );
    const entries = log.split('\0').map((entry) => entry.split('\n').filter(Boolean));
    return entries.filter(([, ...paths]) => paths.some((file) => rereads(file))).map(([commit]) => commit);
  };
  for (const round of laterRounds) {
    const isOnBranch = isStillOnBranch({ commit: round.since, head: headRefOid, directory });
    if (!isOnBranch || changed({ from: reviewed, to: round.since }).length > 0) {
      continue;
    }
    const seen = seenBy(round);
    // What the round saw may have been rewritten since, and a later round can't read on from a commit that is gone.
    const isAhead =
      isStillOnBranch({ commit: seen, head: headRefOid, directory }) &&
      isStillOnBranch({ commit: reviewed, head: seen, directory });
    reviewed = isAhead ? seen : reviewed;
  }
  return { commits: changed({ from: reviewed, to: headRefOid }), reviewedUpTo: reviewed };
}
