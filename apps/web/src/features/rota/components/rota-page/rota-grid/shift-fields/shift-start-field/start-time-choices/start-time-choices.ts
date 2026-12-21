export type StartTimeChoices = { before: string[]; after: string[] };

export function startTimeChoices(times: string[], opensAt: string): StartTimeChoices {
  const index = times.indexOf(opensAt);
  if (index === -1) {
    return { before: [], after: times };
  }
  return { before: times.slice(0, index), after: times.slice(index) };
}
