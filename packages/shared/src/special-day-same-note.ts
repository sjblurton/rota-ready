import { repeatDatesFrom, type SpecialDayRule } from './special-day-rule.js';
import { addDays, daysBetween, isLocalDate } from './week.js';

const SAME_NOTE_WINDOW_DAYS = 30;

export interface NotedSpecialDay extends SpecialDayRule {
  id: string;
  note: string | null;
}

export interface SpecialDayBeingSaved {
  id: string | null;
  date: string;
  note: string | null;
}

export interface SameNoteNearby {
  specialDay: NotedSpecialDay;
  date: string;
}

function comparableNote(note: string | null): string {
  return (note ?? '').trim().toLocaleLowerCase();
}

function dateFallingNear(specialDay: NotedSpecialDay, date: string): string | undefined {
  const windowStart = addDays(date, -SAME_NOTE_WINDOW_DAYS);
  return specialDay.repeatsEveryYear ? repeatDatesFrom(specialDay, windowStart, 1)[0] : specialDay.date;
}

export function specialDayWithSameNoteNearby(
  saved: SpecialDayBeingSaved,
  specialDays: NotedSpecialDay[],
): SameNoteNearby | undefined {
  const note = comparableNote(saved.note);
  if (note === '' || !isLocalDate(saved.date)) return undefined;
  const nearby = specialDays.flatMap((specialDay) => {
    if (specialDay.id === saved.id || comparableNote(specialDay.note) !== note) return [];
    const date = dateFallingNear(specialDay, saved.date);
    if (date === undefined || date === saved.date) return [];
    const distance = Math.abs(daysBetween(saved.date, date));
    return distance <= SAME_NOTE_WINDOW_DAYS ? [{ specialDay, date, distance }] : [];
  });
  const [nearest] = nearby.sort((a, b) => a.distance - b.distance);
  return nearest && { specialDay: nearest.specialDay, date: nearest.date };
}
