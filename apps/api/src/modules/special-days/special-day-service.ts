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
import { afterHoursChange } from '#src/modules/until-close/until-close.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { findCopiedBankHolidaysIn } from '#src/modules/bank-holidays/bank-holiday-data.js';
import {
  countActiveDepartmentsOf,
  findRepeatingSpecialDaysFrom,
  findSpecialDay,
  findSpecialDayOnDate,
  findSpecialDaysFrom,
  moveSpecialDayTo,
  rememberOriginalDate,
  type SpecialDayToSave,
  type SpecialDayVenueKey,
  type StoredSpecialDay,
} from './special-day-data.js';

export interface SpecialDayVenue extends SpecialDayVenueKey {
  timeZone: string;
}

export interface SpecialDayKey {
  id: string;
  venue: SpecialDayVenue;
}

export type SavedSpecialDay = { ok: true; specialDay: SpecialDay };

const YEARS_TO_LOOK_AHEAD_FOR_A_FREE_DATE = 50;

export function oneOffDatesOf(specialDays: StoredSpecialDay[]): string[] {
  return specialDays.filter(({ repeatsEveryYear }) => !repeatsEveryYear).map(({ date }) => date);
}

export function shownOn(today: string, oneOffDates: string[], specialDay: StoredSpecialDay): SpecialDay {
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

export function todayAt(clock: Clock, venue: SpecialDayVenue): string {
  return localDateOf(clock.now(), venue.timeZone);
}

export function hasPassed(clock: Clock, date: string, venue: SpecialDayVenue): boolean {
  return date < todayAt(clock, venue);
}

type ShownArguments = { clock: Clock; venue: SpecialDayVenue; specialDay: StoredSpecialDay };

export async function shown(tx: DbClient, { clock, venue, specialDay }: ShownArguments): Promise<SpecialDay> {
  const today = todayAt(clock, venue);
  return shownOn(today, oneOffDatesOf(await findSpecialDaysFrom(tx, venue, today)), specialDay);
}

export async function toSaveOrRefuse(
  tx: DbClient,
  venue: SpecialDayVenue,
  { followsBankHoliday, ...request }: SpecialDayRequest,
): Promise<Refused<'not_found' | 'special_day_not_bank_holiday'> | { ok: true; toSave: SpecialDayToSave }> {
  const departmentIds = request.departments.map(({ departmentId }) => departmentId);
  if ((await countActiveDepartmentsOf(tx, venue.id, departmentIds)) !== departmentIds.length) {
    return refuse(apiErrorCode.not_found);
  }
  if (!followsBankHoliday || !request.repeatsEveryYear) {
    return { ok: true, toSave: { ...request, followsBankHoliday: null } };
  }
  const bankHolidays = await findCopiedBankHolidaysIn(tx, venue.bankHolidayArea);
  const bankHoliday = bankHolidays.find(({ date }) => date === request.date);
  if (!bankHoliday) {
    return refuse(apiErrorCode.special_day_not_bank_holiday);
  }
  return { ok: true, toSave: { ...request, followsBankHoliday: bankHoliday.title } };
}

type ChangeHoursOfArguments<Changed> = {
  clock: Clock;
  venue: SpecialDayVenue;
  change: (tx: Prisma.TransactionClient) => Promise<Changed>;
};

export function changeHoursOf<Changed extends { ok: boolean }>(
  db: Db,
  { clock, venue, change }: ChangeHoursOfArguments<Changed>,
): Promise<Changed> {
  const now = clock.now();
  return db.$transaction(async (tx) => {
    await lockVenueUntilCommit(tx, venue.id);
    const changed = await change(tx);
    if (changed.ok) {
      await afterHoursChange(tx, { venueId: venue.id }, now);
    }
    return changed;
  });
}

export async function findUpcoming(tx: Prisma.TransactionClient, clock: Clock, { id, venue }: SpecialDayKey) {
  const specialDay = await findSpecialDay(tx, venue, id);
  if (!specialDay) {
    return refuse(apiErrorCode.not_found);
  }
  const lastDate = lastDateOf(specialDay);
  if (lastDate && hasPassed(clock, lastDate, venue)) {
    return refuse(apiErrorCode.special_day_past);
  }
  return { ok: true as const, specialDay };
}

async function laterFreeDate(
  tx: Prisma.TransactionClient,
  venue: SpecialDayVenue,
  repeating: StoredSpecialDay,
): Promise<string | null> {
  const laterDates = repeatDatesFrom(repeating, addDays(repeating.date, 1), YEARS_TO_LOOK_AHEAD_FOR_A_FREE_DATE);
  for (const date of laterDates) {
    if (!(await findSpecialDayOnDate(tx, { venue, date }))) {
      return date;
    }
  }
  return null;
}

type FreeDateOrRefuseArguments = { venue: SpecialDayVenue; toSave: SpecialDayToSave; exceptId?: string | undefined };

async function clashesWithRepeatingDay(
  tx: Prisma.TransactionClient,
  { venue, toSave, exceptId }: FreeDateOrRefuseArguments,
) {
  const repeating = await findRepeatingSpecialDaysFrom(tx, venue, toSave.date);
  return repeating.some((other) => other.id !== exceptId && repeatsOnSameDay(ruleOf(toSave), other));
}

export async function freeDateOrRefuse(
  tx: Prisma.TransactionClient,
  { venue, toSave, exceptId }: FreeDateOrRefuseArguments,
): Promise<Refused<'special_day_taken'> | null> {
  const onDate = await findSpecialDayOnDate(tx, { venue, date: toSave.date, exceptId });
  const doesOneOffWinThatYear = !!onDate?.repeatsEveryYear && !toSave.repeatsEveryYear;
  if (onDate && !doesOneOffWinThatYear) {
    return refuse(apiErrorCode.special_day_taken);
  }
  if (toSave.repeatsEveryYear && (await clashesWithRepeatingDay(tx, { venue, toSave, exceptId }))) {
    return refuse(apiErrorCode.special_day_taken);
  }
  if (!onDate) {
    return null;
  }
  const laterDate = await laterFreeDate(tx, venue, onDate);
  if (!laterDate) {
    return refuse(apiErrorCode.special_day_taken);
  }
  await rememberOriginalDate(tx, { id: onDate.id, originalDate: onDate.originalDate ?? onDate.date });
  await moveSpecialDayTo(tx, { id: onDate.id, date: laterDate });
  return null;
}

type EarlierFreeDateArguments = { venue: SpecialDayVenue; yearly: StoredSpecialDay; today: string };

async function earlierFreeDate(
  tx: Prisma.TransactionClient,
  { venue, yearly, today }: EarlierFreeDateArguments,
): Promise<string | null> {
  const { originalDate, date } = yearly;
  if (!originalDate) {
    return null;
  }
  const fromDate = originalDate > today ? originalDate : today;
  const repeatDates = repeatDatesFrom({ ...yearly, date: originalDate }, fromDate, YEARS_TO_LOOK_AHEAD_FOR_A_FREE_DATE);
  const earlierDates = repeatDates.filter((repeatDate) => repeatDate < date);
  for (const earlier of earlierDates) {
    if (!(await findSpecialDayOnDate(tx, { venue, date: earlier }))) {
      return earlier;
    }
  }
  return null;
}

type MoveStartsBackArguments = { clock: Clock; venue: SpecialDayVenue };

export async function moveStartsBack(tx: Prisma.TransactionClient, { clock, venue }: MoveStartsBackArguments) {
  const today = todayAt(clock, venue);
  const yearlies = await findRepeatingSpecialDaysFrom(tx, venue, today);
  for (const yearly of yearlies) {
    const freeDate = await earlierFreeDate(tx, { venue, yearly, today });
    if (freeDate) {
      await moveSpecialDayTo(tx, { id: yearly.id, date: freeDate });
    }
  }
}

export function hasRepeatedBefore(clock: Clock, specialDay: StoredSpecialDay, venue: SpecialDayVenue): boolean {
  return specialDay.repeatsEveryYear && hasPassed(clock, specialDay.date, venue);
}
