const screenChangeNames = { A: 'added', M: 'changed', D: 'removed' };
const screensCommittedOutcomes = new Set(['pushed', 'confirmed', 'unchanged']);

function changedScreensArtifact({ changedScreensUrl }) {
  return changedScreensUrl ? `the [changed-screens](${changedScreensUrl}) artifact` : 'the changed-screens artifact';
}

function commitLink({ commit, repositoryUrl }) {
  if (commit && repositoryUrl) {
    return `[${commit.slice(0, 7)}](${repositoryUrl}/commit/${commit})`;
  }
  return commit?.slice(0, 7);
}

const outcomeLines = {
  pushed: ({ count, commit, repositoryUrl }) =>
    `CI committed ${count} that changed in ${commitLink({ commit, repositoryUrl })}, so **Files changed** shows each one before and after.`,
  confirmed: ({ commit, repositoryUrl }) =>
    `This commit, ${commitLink({ commit, repositoryUrl })}, is CI's screens commit, and this run took the same screens again.`,
  'no-token': ({ count, artifact }) =>
    `${count} changed, but CI didn't commit them, because the \`SCREENS_PUSH_TOKEN\` secret isn't set (\`bash .github/scripts/screens-token-wizard.sh\`). They're in ${artifact}.`,
  main: ({ count, artifact }) => `${count} changed. CI never commits to \`main\`, so they're in ${artifact}.`,
  fork: ({ count, artifact }) => `${count} changed. CI never pushes to a fork's branch, so they're in ${artifact}.`,
  repeat: ({ count, artifact }) =>
    `${count} changed again on CI's own screens commit, so a screen isn't the same from run to run. CI didn't push them, and the Key screens job fails until that screen is stable. They're in ${artifact}.`,
  'push-failed': ({ count, artifact }) =>
    `${count} changed, but CI couldn't push them: the branch moved on, or \`SCREENS_PUSH_TOKEN\` has expired. They're in ${artifact}.`,
};

function outcomeLine({ summary, repositoryUrl, changedScreensUrl }) {
  const { outcome, commit, thisRun } = summary;
  const count = `${thisRun.length} ${thisRun.length === 1 ? 'screen' : 'screens'}`;
  const describe = outcomeLines[outcome];
  if (!describe) {
    return;
  }
  return describe({ count, commit, repositoryUrl, artifact: changedScreensArtifact({ changedScreensUrl }) });
}

function screenName({ change, ref, repositoryUrl }) {
  if (!repositoryUrl || !ref || change.status === 'D') {
    return change.screen;
  }
  return `[${change.screen}](${repositoryUrl}/blob/${ref}/${change.path})`;
}

export function keyScreenLines({ summary, repositoryUrl, headSha, changedScreensUrl }) {
  if (!summary) {
    return ["The key screens didn't run on this run."];
  }
  const hasChanged = summary.sinceBase.length > 0 || summary.thisRun.length > 0;
  if (!hasChanged) {
    return ['No key screen changed.'];
  }
  const ref = screensCommittedOutcomes.has(summary.outcome) ? (summary.commit ?? headSha) : undefined;
  return [
    '### Key screens',
    '',
    outcomeLine({ summary, repositoryUrl, changedScreensUrl }) ?? 'No key screen changed on this run.',
    '',
    ...(summary.sinceBase.length === 0
      ? []
      : [
          '| Screen | Change |',
          '|---|---|',
          ...summary.sinceBase.map(
            (change) =>
              `| ${screenName({ change, ref, repositoryUrl })} | ${screenChangeNames[change.status] ?? change.status} |`,
          ),
        ]),
  ];
}
