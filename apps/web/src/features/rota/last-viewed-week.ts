import { isWeekStart } from '@rota-ready/shared';

function storageKey(venueId: string) {
  return `rota-ready:last-viewed-week:${venueId}`;
}

export function rememberViewedWeek(venueId: string, weekStart: string) {
  try {
    sessionStorage.setItem(storageKey(venueId), weekStart);
  } catch {
    return;
  }
}

export function lastViewedWeek(venueId: string): string | undefined {
  try {
    const weekStart = sessionStorage.getItem(storageKey(venueId));
    return weekStart !== null && isWeekStart(weekStart) ? weekStart : undefined;
  } catch {
    return undefined;
  }
}
