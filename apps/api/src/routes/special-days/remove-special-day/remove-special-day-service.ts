import { addDays } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { Refused } from '#src/lib/service-result.js';
import {
  changeHoursOf,
  findUpcoming,
  hasRepeatedBefore,
  moveStartsBack,
  todayAt,
  type SpecialDayKey,
} from '#src/modules/special-days/special-day-service.js';
import { deleteSpecialDay, stopRepeatingAfter } from './remove-special-day-data.js';

type CreateRemoveSpecialDayServiceArguments = { db: Db; clock: Clock };

export function createRemoveSpecialDayService({ db, clock }: CreateRemoveSpecialDayServiceArguments) {
  return function removeSpecialDay(
    key: SpecialDayKey,
  ): Promise<Refused<'not_found' | 'special_day_past'> | { ok: true }> {
    return changeHoursOf(db, {
      clock,
      venue: key.venue,
      change: async (tx) => {
        const upcoming = await findUpcoming(tx, clock, key);
        if (!upcoming.ok) {
          return upcoming;
        }
        if (hasRepeatedBefore(clock, upcoming.specialDay, key.venue)) {
          await stopRepeatingAfter(tx, { id: key.id, lastDate: addDays(todayAt(clock, key.venue), -1) });
        } else {
          await deleteSpecialDay(tx, key.id);
          await moveStartsBack(tx, { clock, venue: key.venue });
        }
        return { ok: true as const };
      },
    });
  };
}

export type RemoveSpecialDayService = ReturnType<typeof createRemoveSpecialDayService>;
