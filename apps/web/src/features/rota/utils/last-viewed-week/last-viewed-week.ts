import { isWeekStart, weekStartOf } from '@rota-ready/shared';
import { z } from 'zod';

const KEY_PREFIX = 'rota-ready:last-viewed-week:';

const viewedWeekSchema = z.object({
  weekStart: z.string().refine(isWeekStart),
  departmentId: z.uuid().optional(),
  rememberedAt: z.iso.datetime(),
});

export interface ViewedWeek {
  weekStart: string;
  departmentId?: string | undefined;
}

function storageKey(venueId: string) {
  return `${KEY_PREFIX}${venueId}`;
}

function removeStoredViewedWeeks() {
  for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
    const key = sessionStorage.key(index);
    if (key?.startsWith(KEY_PREFIX)) {
      sessionStorage.removeItem(key);
    }
  }
}

export function forgetViewedWeeks() {
  try {
    removeStoredViewedWeeks();
  } catch {
    return;
  }
}

export function rememberViewedWeek(venueId: string, viewed: ViewedWeek, now: Date) {
  try {
    sessionStorage.setItem(storageKey(venueId), JSON.stringify({ ...viewed, rememberedAt: now.toISOString() }));
  } catch {
    return;
  }
}

type LastViewedWeekArguments = { now: Date; timeZone: string };

function readStoredViewedWeek(venueId: string, { now, timeZone }: LastViewedWeekArguments) {
  const stored = sessionStorage.getItem(storageKey(venueId));
  if (stored === null) {
    return undefined;
  }
  const parsed = viewedWeekSchema.safeParse(JSON.parse(stored));
  if (!parsed.success) {
    return undefined;
  }
  const { weekStart, departmentId, rememberedAt } = parsed.data;
  const wasRememberedThisWeek = weekStartOf(new Date(rememberedAt), timeZone) === weekStartOf(now, timeZone);
  return wasRememberedThisWeek ? { weekStart, departmentId } : undefined;
}

export function lastViewedWeek(venueId: string, viewing: LastViewedWeekArguments) {
  try {
    return readStoredViewedWeek(venueId, viewing);
  } catch {
    return undefined;
  }
}
