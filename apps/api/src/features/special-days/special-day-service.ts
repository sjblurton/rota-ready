import {
  addDays,
  apiErrorCode,
  lastDateOf,
  localDateOf,
  nextRepeatDate,
  repeatDatesFrom,
  repeatsOnSameDay,
  type SpecialDay,
  type SpecialDayRequest,
  type SpecialDayRule,
} from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Db, DbClient } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { afterHoursChange } from '#src/features/rota/until-close.js';
import { lockVenueUntilCommit } from '#src/features/venues/venue-data.js';
import { findCopiedBankHolidaysIn } from '#src/features/bank-holidays/bank-holiday-data.js';
import {
  countActiveDepartmentsOf,
  createSpecialDay,
  deleteSpecialDay,
  findRepeatingSpecialDaysFrom,
  findSpecialDay,
  findSpecialDayOnDate,
  findSpecialDaysFrom,
  moveSpecialDayTo,
  replaceSpecialDay,
  stopRepeatingAfter,
  type SpecialDayToSave,
  type SpecialDayVenueKey,
  type StoredSpecialDay,
} from './special-day-data.js';

interface SpecialDayVenue extends SpecialDayVenueKey {
  timeZone: string;
}

export interface SpecialDayKey {
  id: string;
  venue: SpecialDayVenue;
}

type SavedSpecialDay = { ok: true; specialDay: SpecialDay };

const YEARS_TO_LOOK_AHEAD_FOR_A_FREE_DATE = 50;

function oneOffDatesOf(specialDays: StoredSpecialDay[]): string[] {
  return specialDays.filter(({ repeatsEveryYear }) => !repeatsEveryYear).map(({ date }) => date);
}

function shownOn(today: string, oneOffDates: string[], specialDay: StoredSpecialDay): SpecialDay {
  const { id, date, note, periods, departments, repeatsEveryYear, followsBankHoliday } = specialDay;
  const shownDate = repeatsEveryYear ? nextRepeatDate(specialDay, today, oneOffDates) : date;
  return {
    id,
    date: shownDate,
    note,
    periods,
    departments,
    repeatsEveryYear,
    followsBankHoliday: followsBankHoliday && {
      title: followsBankHoliday.title,
      dates: repeatDatesFrom(specialDay, today, YEARS_TO_LOOK_AHEAD_FOR_A_FREE_DATE),
    },
  };
}

function ruleOf(toSave: SpecialDayToSave): SpecialDayRule {
  const { followsBankHoliday: title } = toSave;
  return { ...toSave, repeatsUntil: null, followsBankHoliday: title === null ? null : { title, dates: [] } };
}

function bySpecialDayDate(a: SpecialDay, b: SpecialDay): number {
  return a.date.localeCompare(b.date);
}

export function createSpecialDayService({ db, clock }: { db: Db; clock: Clock }) {
  function todayAt(venue: SpecialDayVenue): string {
    return localDateOf(clock.now(), venue.timeZone);
  }

  function hasPassed(date: string, venue: SpecialDayVenue): boolean {
    return date < todayAt(venue);
  }

  async function shown(tx: DbClient, venue: SpecialDayVenue, specialDay: StoredSpecialDay): Promise<SpecialDay> {
    const today = todayAt(venue);
    return shownOn(today, oneOffDatesOf(await findSpecialDaysFrom(tx, venue, today)), specialDay);
  }

  async function toSaveOrRefuse(
    tx: DbClient,
    venue: SpecialDayVenue,
    { followsBankHoliday, ...request }: SpecialDayRequest,
  ): Promise<{ ok: true; toSave: SpecialDayToSave } | Refused<'not_found' | 'special_day_not_bank_holiday'>> {
    const departmentIds = request.departments.map(({ departmentId }) => departmentId);
    if ((await countActiveDepartmentsOf(tx, venue.id, departmentIds)) !== departmentIds.length) {
      return refuse(apiErrorCode.not_found);
    }
    if (!followsBankHoliday || !request.repeatsEveryYear) {
      return { ok: true, toSave: { ...request, followsBankHoliday: null } };
    }
    const bankHolidays = await findCopiedBankHolidaysIn(tx, venue.bankHolidayArea);
    const bankHoliday = bankHolidays.find(({ date }) => date === request.date);
    if (!bankHoliday) return refuse(apiErrorCode.special_day_not_bank_holiday);
    return { ok: true, toSave: { ...request, followsBankHoliday: bankHoliday.title } };
  }

  function changeHoursOf<Changed extends { ok: boolean }>(
    venue: SpecialDayVenue,
    change: (tx: Prisma.TransactionClient) => Promise<Changed>,
  ): Promise<Changed> {
    const now = clock.now();
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, venue.id);
      const changed = await change(tx);
      if (changed.ok) await afterHoursChange(tx, { venueId: venue.id }, now);
      return changed;
    });
  }

  async function findUpcoming(tx: Prisma.TransactionClient, { id, venue }: SpecialDayKey) {
    const specialDay = await findSpecialDay(tx, venue, id);
    if (!specialDay) return refuse(apiErrorCode.not_found);
    const lastDate = lastDateOf(specialDay);
    if (lastDate && hasPassed(lastDate, venue)) return refuse(apiErrorCode.special_day_past);
    return { ok: true as const, specialDay };
  }

  async function laterFreeDate(
    tx: Prisma.TransactionClient,
    venue: SpecialDayVenue,
    repeating: StoredSpecialDay,
  ): Promise<string | null> {
    const laterDates = repeatDatesFrom(repeating, addDays(repeating.date, 1), YEARS_TO_LOOK_AHEAD_FOR_A_FREE_DATE);
    for (const date of laterDates) {
      if (!(await findSpecialDayOnDate(tx, venue, date))) return date;
    }
    return null;
  }

  async function freeDateOrRefuse(
    tx: Prisma.TransactionClient,
    venue: SpecialDayVenue,
    toSave: SpecialDayToSave,
    exceptId?: string,
  ): Promise<Refused<'special_day_taken'> | null> {
    const onDate = await findSpecialDayOnDate(tx, venue, toSave.date, exceptId);
    const oneOffWinsThatYear = !!onDate?.repeatsEveryYear && !toSave.repeatsEveryYear;
    if (onDate && !oneOffWinsThatYear) return refuse(apiErrorCode.special_day_taken);
    if (toSave.repeatsEveryYear) {
      const repeating = await findRepeatingSpecialDaysFrom(tx, venue, toSave.date);
      const clashes = repeating.some((other) => other.id !== exceptId && repeatsOnSameDay(ruleOf(toSave), other));
      if (clashes) return refuse(apiErrorCode.special_day_taken);
    }
    if (!onDate) return null;
    const laterDate = await laterFreeDate(tx, venue, onDate);
    if (!laterDate) return refuse(apiErrorCode.special_day_taken);
    await moveSpecialDayTo(tx, onDate.id, laterDate);
    return null;
  }

  async function archivePastYears(tx: Prisma.TransactionClient, venue: SpecialDayVenue, specialDay: StoredSpecialDay) {
    const { date, note, periods, departments, followsBankHoliday } = specialDay;
    await createSpecialDay(
      tx,
      venue,
      { date, note, periods, departments, repeatsEveryYear: true, followsBankHoliday: followsBankHoliday?.title ?? null },
      addDays(todayAt(venue), -1),
    );
  }

  function hasRepeatedBefore(specialDay: StoredSpecialDay, venue: SpecialDayVenue): boolean {
    return specialDay.repeatsEveryYear && hasPassed(specialDay.date, venue);
  }

  return {
    async list(venue: SpecialDayVenue): Promise<SpecialDay[]> {
      const today = todayAt(venue);
      const specialDays = await findSpecialDaysFrom(db, venue, today);
      const oneOffDates = oneOffDatesOf(specialDays);
      return specialDays.map((specialDay) => shownOn(today, oneOffDates, specialDay)).sort(bySpecialDayDate);
    },

    add(
      venue: SpecialDayVenue,
      request: SpecialDayRequest,
    ): Promise<
      SavedSpecialDay | Refused<'not_found' | 'special_day_taken' | 'special_day_past' | 'special_day_not_bank_holiday'>
    > {
      if (hasPassed(request.date, venue)) return Promise.resolve(refuse(apiErrorCode.special_day_past));
      return changeHoursOf(venue, async (tx) => {
        const checked = await toSaveOrRefuse(tx, venue, request);
        if (!checked.ok) return checked;
        const taken = await freeDateOrRefuse(tx, venue, checked.toSave);
        if (taken) return taken;
        const specialDay = await createSpecialDay(tx, venue, checked.toSave);
        return { ok: true as const, specialDay: await shown(tx, venue, specialDay) };
      });
    },

    edit(
      key: SpecialDayKey,
      request: SpecialDayRequest,
    ): Promise<
      SavedSpecialDay | Refused<'not_found' | 'special_day_taken' | 'special_day_past' | 'special_day_not_bank_holiday'>
    > {
      return changeHoursOf(key.venue, async (tx) => {
        const upcoming = await findUpcoming(tx, key);
        if (!upcoming.ok) return upcoming;
        if (hasPassed(request.date, key.venue)) return refuse(apiErrorCode.special_day_past);
        const checked = await toSaveOrRefuse(tx, key.venue, request);
        if (!checked.ok) return checked;
        const taken = await freeDateOrRefuse(tx, key.venue, checked.toSave, key.id);
        if (taken) return taken;
        const specialDay = await replaceSpecialDay(tx, key.venue, key.id, checked.toSave);
        if (hasRepeatedBefore(upcoming.specialDay, key.venue)) await archivePastYears(tx, key.venue, upcoming.specialDay);
        return { ok: true as const, specialDay: await shown(tx, key.venue, specialDay) };
      });
    },

    remove(key: SpecialDayKey): Promise<{ ok: true } | Refused<'not_found' | 'special_day_past'>> {
      return changeHoursOf(key.venue, async (tx) => {
        const upcoming = await findUpcoming(tx, key);
        if (!upcoming.ok) return upcoming;
        if (hasRepeatedBefore(upcoming.specialDay, key.venue)) {
          await stopRepeatingAfter(tx, key.id, addDays(todayAt(key.venue), -1));
        } else {
          await deleteSpecialDay(tx, key.id);
        }
        return { ok: true as const };
      });
    },
  };
}

export type SpecialDayService = ReturnType<typeof createSpecialDayService>;
