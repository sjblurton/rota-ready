import { addDays, apiErrorCode, type SpecialDayRequest } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  createSpecialDay,
  type SpecialDayToSave,
  type StoredSpecialDay,
} from '#src/modules/special-days/special-day-data.js';
import {
  changeHoursOf,
  findUpcoming,
  freeDateOrRefuse,
  hasPassed,
  hasRepeatedBefore,
  moveStartsBack,
  shown,
  todayAt,
  toSaveOrRefuse,
  type SavedSpecialDay,
  type SpecialDayKey,
  type SpecialDayVenue,
} from '#src/modules/special-days/special-day-service.js';
import { replaceSpecialDay } from './edit-special-day-data.js';

type CreateEditSpecialDayServiceArguments = { db: Db; clock: Clock };

function repeatsFromTheSameStart(before: StoredSpecialDay, toSave: SpecialDayToSave): boolean {
  return (
    toSave.repeatsEveryYear &&
    toSave.date === before.date &&
    toSave.followsBankHoliday === (before.followsBankHoliday?.title ?? null)
  );
}

export function createEditSpecialDayService({ db, clock }: CreateEditSpecialDayServiceArguments) {
  async function archivePastYears(tx: Prisma.TransactionClient, venue: SpecialDayVenue, specialDay: StoredSpecialDay) {
    const { date, note, periods, departments, followsBankHoliday } = specialDay;
    await createSpecialDay(tx, {
      venue,
      toSave: {
        date,
        note,
        periods,
        departments,
        repeatsEveryYear: true,
        followsBankHoliday: followsBankHoliday?.title ?? null,
      },
      repeatsUntil: addDays(todayAt(clock, venue), -1),
    });
  }

  return function editSpecialDay(
    key: SpecialDayKey,
    request: SpecialDayRequest,
  ): Promise<
    SavedSpecialDay | Refused<'not_found' | 'special_day_taken' | 'special_day_past' | 'special_day_not_bank_holiday'>
  > {
    return changeHoursOf(db, {
      clock,
      venue: key.venue,
      change: async (tx) => {
        const upcoming = await findUpcoming(tx, clock, key);
        if (!upcoming.ok) {
          return upcoming;
        }
        if (hasPassed(clock, request.date, key.venue)) {
          return refuse(apiErrorCode.special_day_past);
        }
        const checked = await toSaveOrRefuse(tx, key.venue, request);
        if (!checked.ok) {
          return checked;
        }
        const taken = await freeDateOrRefuse(tx, { venue: key.venue, toSave: checked.toSave, exceptId: key.id });
        if (taken) {
          return taken;
        }
        const specialDay = await replaceSpecialDay(tx, {
          venue: key.venue,
          id: key.id,
          toSave: checked.toSave,
          keepsOriginalDate: repeatsFromTheSameStart(upcoming.specialDay, checked.toSave),
        });
        if (hasRepeatedBefore(clock, upcoming.specialDay, key.venue)) {
          await archivePastYears(tx, key.venue, upcoming.specialDay);
        }
        if (!upcoming.specialDay.repeatsEveryYear) {
          await moveStartsBack(tx, { clock, venue: key.venue });
        }
        return { ok: true as const, specialDay: await shown(tx, { clock, venue: key.venue, specialDay }) };
      },
    });
  };
}

export type EditSpecialDayService = ReturnType<typeof createEditSpecialDayService>;
