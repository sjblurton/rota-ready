import { isCountedSource, isWebFileToJudge } from './ci-report-new-files.mjs';

function webReason(journey) {
  if (!journey) {
    return 'journey coverage missing on this run';
  }
  if (journey.incomplete.length > 0) {
    return 'journey coverage incomplete on this run';
  }
}

function groupsOf({ added, summaries, journey }) {
  const counted = added.filter((file) => isCountedSource(file));
  const packageGroups = summaries
    .filter(({ summary }) => !summary)
    .map(({ name, subject, dir }) => ({
      subject,
      reason: `${name} coverage missing on this run`,
      files: counted.filter((file) => file.startsWith(`${dir}/`)),
    }));
  const webFiles = counted.filter((file) => isWebFileToJudge({ added, file }));
  return [...packageGroups, { subject: 'the web app', reason: webReason(journey), files: webFiles }];
}

export function uncheckedLines({ added, summaries, journey }) {
  return groupsOf({ added, summaries, journey })
    .filter(({ reason, files }) => reason && files.length > 0)
    .map(({ subject, reason, files }) => {
      const noun = files.length === 1 ? 'new file' : 'new files';
      return `Not checked: ${files.length} ${noun} in ${subject} (${reason}).`;
    });
}
