import { isWeekStart } from '@rota-ready/shared';

const KEY_PREFIX = 'rota-ready:last-viewed-week:';

function storageKey(venueId: string) {
  return `${KEY_PREFIX}${venueId}`;
}

export function forgetViewedWeeks() {
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = sessionStorage.key(index);
      if (key?.startsWith(KEY_PREFIX)) sessionStorage.removeItem(key);
    }
  } catch {
    return;
  }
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
    return;
  }
}
