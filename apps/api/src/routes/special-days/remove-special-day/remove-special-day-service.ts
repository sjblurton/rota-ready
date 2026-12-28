import { addDays, repeatDatesFrom } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { Refused } from '#src/lib/service-result.js';
import {
  findRepeatingSpecialDaysFrom,
  findSpecialDaysFrom,
  moveSpecialDayTo,
  type StoredSpecialDay,
} from '#src/modules/special-days/special-day-data.js';
import {
  changeHoursOf,
  findUpcoming,
  hasRepeatedBefore,
  oneOffDatesOf,
  todayAt,
  type SpecialDayKey,
  type SpecialDayVenue,
} from '#src/modules/special-days/special-day-service.js';
import { deleteSpecialDay, findIdsAddedBefore, stopRepeatingAfter } from './remove-special-day-data.js';

const REPEATS_TO_LOOK_THROUGH = 50;

type StartMovedPastArguments = { yearly: StoredSpecialDay; date: string; oneOffDates: string[] };

function startMovedPast({ yearly, date, oneOffDates }: StartMovedPastArguments): boolean {
  if (yearly.followsBankHoliday && !yearly.followsBankHoliday.dates.includes(date)) {
    return false;
  }
  const repeatDates = repeatDatesFrom({ ...yearly, date }, date, REPEATS_TO_LOOK_THROUGH);
  const start = repeatDates.indexOf(yearly.date);
  return start > 0 && repeatDates.slice(0, start).every((skipped) => oneOffDates.includes(skipped));
}

type FindYearlyMovedOffArguments = { venue: SpecialDayVenue; removed: StoredSpecialDay };

async function findYearlyMovedOff(tx: Prisma.TransactionClient, { venue, removed }: FindYearlyMovedOffArguments) {
  if (removed.repeatsEveryYear) {
    return undefined;
  }
  const { date } = removed;
  const addedBefore = await findIdsAddedBefore(tx, removed.id);
  const oneOffDates = oneOffDatesOf(await findSpecialDaysFrom(tx, venue, date));
  const repeating = await findRepeatingSpecialDaysFrom(tx, venue, date);
  return repeating.find((yearly) => addedBefore.has(yearly.id) && startMovedPast({ yearly, date, oneOffDates }));
}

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
          return { ok: true as const };
        }
        const yearly = await findYearlyMovedOff(tx, { venue: key.venue, removed: upcoming.specialDay });
        await deleteSpecialDay(tx, key.id);
        if (yearly) {
          await moveSpecialDayTo(tx, { id: yearly.id, date: upcoming.specialDay.date });
        }
        return { ok: true as const };
      },
    });
  };
}

export type RemoveSpecialDayService = ReturnType<typeof createRemoveSpecialDayService>;
