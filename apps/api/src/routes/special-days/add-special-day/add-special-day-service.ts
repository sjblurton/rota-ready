import { apiErrorCode, type SpecialDayRequest } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { createSpecialDay } from '#src/modules/special-days/special-day-data.js';
import {
  changeHoursOf,
  freeDateOrRefuse,
  hasPassed,
  shown,
  toSaveOrRefuse,
  type SavedSpecialDay,
  type SpecialDayVenue,
} from '#src/modules/special-days/special-day-service.js';

type CreateAddSpecialDayServiceArguments = { db: Db; clock: Clock };

export function createAddSpecialDayService({ db, clock }: CreateAddSpecialDayServiceArguments) {
  return function addSpecialDay(
    venue: SpecialDayVenue,
    request: SpecialDayRequest,
  ): Promise<
    SavedSpecialDay | Refused<'not_found' | 'special_day_taken' | 'special_day_past' | 'special_day_not_bank_holiday'>
  > {
    if (hasPassed(clock, request.date, venue)) {
      return Promise.resolve(refuse(apiErrorCode.special_day_past));
    }
    return changeHoursOf(db, {
      clock,
      venue,
      change: async (tx) => {
        const checked = await toSaveOrRefuse(tx, venue, request);
        if (!checked.ok) {
          return checked;
        }
        const taken = await freeDateOrRefuse(tx, { venue, toSave: checked.toSave });
        if (taken) {
          return taken;
        }
        const specialDay = await createSpecialDay(tx, { venue, toSave: checked.toSave });
        return { ok: true as const, specialDay: await shown(tx, { clock, venue, specialDay }) };
      },
    });
  };
}

export type AddSpecialDayService = ReturnType<typeof createAddSpecialDayService>;
