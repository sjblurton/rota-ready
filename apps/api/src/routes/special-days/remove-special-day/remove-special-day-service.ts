import { addDays } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { Refused } from '#src/lib/service-result.js';
import {
  changeHoursOf,
  findUpcoming,
  hasRepeatedBefore,
  todayAt,
  type SpecialDayKey,
} from '#src/modules/special-days/special-day-service.js';
import { deleteSpecialDay, stopRepeatingAfter } from './remove-special-day-data.js';

export function createRemoveSpecialDayService({ db, clock }: { db: Db; clock: Clock }) {
  return function removeSpecialDay(
    key: SpecialDayKey,
  ): Promise<{ ok: true } | Refused<'not_found' | 'special_day_past'>> {
    return changeHoursOf(db, {
      clock,
      venue: key.venue,
      change: async (tx) => {
        const upcoming = await findUpcoming(tx, clock, key);
        if (!upcoming.ok) return upcoming;
        if (hasRepeatedBefore(clock, upcoming.specialDay, key.venue)) {
          await stopRepeatingAfter(tx, key.id, addDays(todayAt(clock, key.venue), -1));
        } else {
          await deleteSpecialDay(tx, key.id);
        }
        return { ok: true as const };
      },
    });
  };
}

export type RemoveSpecialDayService = ReturnType<typeof createRemoveSpecialDayService>;
