export const CHOOSE_TIME = '';

export function startTimeChoices(times: string[], opensAt: string): string[] {
  const index = times.indexOf(opensAt);
  if (index === -1) {
    return [CHOOSE_TIME, ...times];
  }
  return [...times.slice(0, index), CHOOSE_TIME, ...times.slice(index)];
}
