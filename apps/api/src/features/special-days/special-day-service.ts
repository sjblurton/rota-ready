import {
  addDays,
  apiErrorCode,
  lastDateOf,
  localDateOf,
  nextYearlyDate,
  repeatsOnSameDay,
  yearlyDatesFrom,
  type SpecialDay,
  type SpecialDayRequest,
} from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Db, DbClient } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { changeHoursAndMoveUntilCloseShifts } from '#src/features/rota/shift-service.js';
import {
  createSpecialDay,
  deleteSpecialDay,
  findRepeatingSpecialDaysFrom,
  findSpecialDay,
  findSpecialDayOnDate,
  findSpecialDaysFrom,
  moveSpecialDayTo,
  replaceSpecialDay,
  stopRepeatingAfter,
  type StoredSpecialDay,
} from './special-day-data.js';

interface SpecialDayVenue {
  id: string;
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

function shownOn(
  today: string,
  oneOffDates: string[],
  { id, date, note, periods, repeatsEveryYear }: StoredSpecialDay,
): SpecialDay {
  const shownDate = repeatsEveryYear ? nextYearlyDate(date, today, oneOffDates) : date;
  return { id, date: shownDate, note, periods, repeatsEveryYear };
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
    return shownOn(today, oneOffDatesOf(await findSpecialDaysFrom(tx, venue.id, today)), specialDay);
  }

  function changeHoursOf<Changed>(
    venue: SpecialDayVenue,
    change: (tx: Prisma.TransactionClient) => Promise<Changed>,
  ): Promise<Changed> {
    return changeHoursAndMoveUntilCloseShifts(db, { venueId: venue.id }, clock.now(), change);
  }

  async function findUpcoming(tx: Prisma.TransactionClient, { id, venue }: SpecialDayKey) {
    const specialDay = await findSpecialDay(tx, venue.id, id);
    if (!specialDay) return refuse(apiErrorCode.not_found);
    const lastDate = lastDateOf(specialDay);
    if (lastDate && hasPassed(lastDate, venue)) return refuse(apiErrorCode.special_day_past);
    return { ok: true as const, specialDay };
  }

  async function moveRepeatingStartPast(tx: Prisma.TransactionClient, venueId: string, repeating: StoredSpecialDay) {
    const laterDates = yearlyDatesFrom(repeating.date, addDays(repeating.date, 1), YEARS_TO_LOOK_AHEAD_FOR_A_FREE_DATE);
    for (const date of laterDates) {
      if (!(await findSpecialDayOnDate(tx, venueId, date))) return moveSpecialDayTo(tx, repeating.id, date);
    }
  }

  async function freeDateOrRefuse(
    tx: Prisma.TransactionClient,
    venueId: string,
    request: SpecialDayRequest,
    exceptId?: string,
  ): Promise<Refused<'special_day_taken'> | null> {
    const onDate = await findSpecialDayOnDate(tx, venueId, request.date, exceptId);
    if (onDate && onDate.repeatsEveryYear && !request.repeatsEveryYear) {
      await moveRepeatingStartPast(tx, venueId, onDate);
    } else if (onDate) {
      return refuse(apiErrorCode.special_day_taken);
    }
    if (!request.repeatsEveryYear) return null;
    const repeating = await findRepeatingSpecialDaysFrom(tx, venueId, request.date);
    const clashes = repeating.some(
      (other) => other.id !== exceptId && repeatsOnSameDay({ ...request, repeatsUntil: null }, other),
    );
    return clashes ? refuse(apiErrorCode.special_day_taken) : null;
  }

  async function archivePastYears(tx: Prisma.TransactionClient, venue: SpecialDayVenue, specialDay: StoredSpecialDay) {
    const { date, note, periods } = specialDay;
    await createSpecialDay(tx, venue.id, { date, note, periods, repeatsEveryYear: true }, addDays(todayAt(venue), -1));
  }

  function hasRepeatedBefore(specialDay: StoredSpecialDay, venue: SpecialDayVenue): boolean {
    return specialDay.repeatsEveryYear && hasPassed(specialDay.date, venue);
  }

  return {
    async list(venue: SpecialDayVenue): Promise<SpecialDay[]> {
      const today = todayAt(venue);
      const specialDays = await findSpecialDaysFrom(db, venue.id, today);
      const oneOffDates = oneOffDatesOf(specialDays);
      return specialDays.map((specialDay) => shownOn(today, oneOffDates, specialDay)).sort(bySpecialDayDate);
    },

    add(
      venue: SpecialDayVenue,
      request: SpecialDayRequest,
    ): Promise<SavedSpecialDay | Refused<'special_day_taken' | 'special_day_past'>> {
      if (hasPassed(request.date, venue)) return Promise.resolve(refuse(apiErrorCode.special_day_past));
      return changeHoursOf(venue, async (tx) => {
        const taken = await freeDateOrRefuse(tx, venue.id, request);
        if (taken) return taken;
        const specialDay = await createSpecialDay(tx, venue.id, request);
        return { ok: true as const, specialDay: await shown(tx, venue, specialDay) };
      });
    },

    edit(
      key: SpecialDayKey,
      request: SpecialDayRequest,
    ): Promise<SavedSpecialDay | Refused<'not_found' | 'special_day_taken' | 'special_day_past'>> {
      return changeHoursOf(key.venue, async (tx) => {
        const upcoming = await findUpcoming(tx, key);
        if (!upcoming.ok) return upcoming;
        if (hasPassed(request.date, key.venue)) return refuse(apiErrorCode.special_day_past);
        const taken = await freeDateOrRefuse(tx, key.venue.id, request, key.id);
        if (taken) return taken;
        const specialDay = await replaceSpecialDay(tx, key.id, request);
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
