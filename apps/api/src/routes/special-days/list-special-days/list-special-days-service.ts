import type { SpecialDay } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { findSpecialDaysFrom } from '#src/modules/special-days/special-day-data.js';
import {
  oneOffDatesOf,
  shownOn,
  todayAt,
  type SpecialDayVenue,
} from '#src/modules/special-days/special-day-service.js';

function bySpecialDayDate(a: SpecialDay, b: SpecialDay): number {
  return a.date.localeCompare(b.date);
}

type CreateListSpecialDaysServiceArguments = { db: Db; clock: Clock; bankHolidays: BankHolidayService };

export function createListSpecialDaysService({ db, clock, bankHolidays }: CreateListSpecialDaysServiceArguments) {
  return async function listSpecialDays(venue: SpecialDayVenue): Promise<SpecialDay[]> {
    await bankHolidays.allOf(venue);
    const today = todayAt(clock, venue);
    const specialDays = await findSpecialDaysFrom(db, venue, today);
    const oneOffDates = oneOffDatesOf(specialDays);
    return specialDays.map((specialDay) => shownOn(today, oneOffDates, specialDay)).toSorted(bySpecialDayDate);
  };
}

export type ListSpecialDaysService = ReturnType<typeof createListSpecialDaysService>;
