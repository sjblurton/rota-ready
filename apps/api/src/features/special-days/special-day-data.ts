import {
  byOpeningTime,
  departmentHours,
  specialDayRulesOfDepartment,
  type BankHoliday,
  type BankHolidayArea,
  type DepartmentSpecialDayRule,
  type FollowedBankHoliday,
  type SpecialDayDepartment,
  type SpecialDayRequest,
  type SpecialDayRule,
} from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { findCopiedBankHolidaysIn } from '#src/features/bank-holidays/bank-holiday-data.js';
import { localDateColumn, localDateOfColumn } from '#src/lib/local-date-column.js';
import { timeOfDay, wallClockTime } from '#src/features/opening-hours/opening-hours-data.js';

const specialDayColumns = {
  id: true,
  date: true,
  note: true,
  repeatsEveryYear: true,
  repeatsUntil: true,
  followsBankHoliday: true,
  periods: { select: { opensAt: true, closesAt: true } },
  departments: {
    where: { department: { archivedAt: null } },
    select: { departmentId: true, usualHours: true, periods: { select: { opensAt: true, closesAt: true } } },
  },
} as const;

interface PeriodRow {
  opensAt: Date;
  closesAt: Date;
}

interface SpecialDayDepartmentRow {
  departmentId: string;
  usualHours: boolean;
  periods: PeriodRow[];
}

interface SpecialDayRow {
  id: string;
  date: Date;
  note: string | null;
  repeatsEveryYear: boolean;
  repeatsUntil: Date | null;
  followsBankHoliday: string | null;
  periods: PeriodRow[];
  departments: SpecialDayDepartmentRow[];
}

export interface SpecialDayVenueKey {
  id: string;
  bankHolidayArea: BankHolidayArea;
}

export type SpecialDayToSave = Omit<SpecialDayRequest, 'followsBankHoliday'> & { followsBankHoliday: string | null };

export interface StoredSpecialDay extends SpecialDayRule {
  id: string;
  departments: SpecialDayDepartment[];
  note: string | null;
  repeatsEveryYear: boolean;
  repeatsUntil: string | null;
  followsBankHoliday: FollowedBankHoliday | null;
}

function followed(title: string | null, bankHolidays: BankHoliday[]): FollowedBankHoliday | null {
  if (title === null) return null;
  return { title, dates: bankHolidays.filter((bankHoliday) => bankHoliday.title === title).map(({ date }) => date) };
}

function shownPeriods(periods: PeriodRow[]) {
  return periods
    .map(({ opensAt, closesAt }) => ({ opensAt: wallClockTime(opensAt), closesAt: wallClockTime(closesAt) }))
    .sort(byOpeningTime);
}

function specialDayDepartmentOf({ departmentId, usualHours, periods }: SpecialDayDepartmentRow): SpecialDayDepartment {
  if (usualHours) return { departmentId, hours: departmentHours.usual };
  if (periods.length === 0) return { departmentId, hours: departmentHours.closed };
  return { departmentId, hours: departmentHours.open, periods: shownPeriods(periods) };
}

function storedSpecialDayOf(
  { id, date, note, repeatsEveryYear, repeatsUntil, followsBankHoliday, periods, departments }: SpecialDayRow,
  bankHolidays: BankHoliday[],
): StoredSpecialDay {
  return {
    id,
    date: localDateOfColumn(date),
    note,
    repeatsEveryYear,
    repeatsUntil: repeatsUntil && localDateOfColumn(repeatsUntil),
    followsBankHoliday: followed(followsBankHoliday, bankHolidays),
    periods: shownPeriods(periods),
    departments: departments.map(specialDayDepartmentOf),
  };
}

async function storedSpecialDaysOf(
  db: DbClient,
  venue: SpecialDayVenueKey,
  rows: SpecialDayRow[],
): Promise<StoredSpecialDay[]> {
  const followsAny = rows.some(({ followsBankHoliday }) => followsBankHoliday !== null);
  const bankHolidays = followsAny ? await findCopiedBankHolidaysIn(db, venue.bankHolidayArea) : [];
  return rows.map((row) => storedSpecialDayOf(row, bankHolidays));
}

async function storedSpecialDayOfRow(
  db: DbClient,
  venue: SpecialDayVenueKey,
  row: SpecialDayRow,
): Promise<StoredSpecialDay> {
  const bankHolidays =
    row.followsBankHoliday === null ? [] : await findCopiedBankHolidaysIn(db, venue.bankHolidayArea);
  return storedSpecialDayOf(row, bankHolidays);
}

function periodRows(periods: SpecialDayRequest['periods']) {
  return periods.map(({ opensAt, closesAt }) => ({ opensAt: timeOfDay(opensAt), closesAt: timeOfDay(closesAt) }));
}

function departmentRows(departments: SpecialDayDepartment[]) {
  return departments.map((department) => ({
    departmentId: department.departmentId,
    usualHours: department.hours === departmentHours.usual,
    periods: { create: department.hours === departmentHours.open ? periodRows(department.periods) : [] },
  }));
}

function stillRepeatingOn(fromDate: string) {
  return { repeatsEveryYear: true, OR: [{ repeatsUntil: null }, { repeatsUntil: { gte: localDateColumn(fromDate) } }] };
}

export async function findSpecialDaysFrom(
  db: DbClient,
  venue: SpecialDayVenueKey,
  fromDate: string,
): Promise<StoredSpecialDay[]> {
  const rows = await db.specialDay.findMany({
    where: {
      venueId: venue.id,
      OR: [{ repeatsEveryYear: false, date: { gte: localDateColumn(fromDate) } }, stillRepeatingOn(fromDate)],
    },
    select: specialDayColumns,
  });
  return storedSpecialDaysOf(db, venue, rows);
}

export async function findRepeatingSpecialDaysFrom(
  db: DbClient,
  venue: SpecialDayVenueKey,
  fromDate: string,
): Promise<StoredSpecialDay[]> {
  const rows = await db.specialDay.findMany({
    where: { venueId: venue.id, ...stillRepeatingOn(fromDate) },
    select: specialDayColumns,
  });
  return storedSpecialDaysOf(db, venue, rows);
}

export async function findSpecialDayCloses(
  db: DbClient,
  venue: SpecialDayVenueKey,
  departmentId: string,
): Promise<DepartmentSpecialDayRule[]> {
  const rows = await db.specialDay.findMany({ where: { venueId: venue.id }, select: specialDayColumns });
  return specialDayRulesOfDepartment(departmentId, await storedSpecialDaysOf(db, venue, rows));
}

export async function countActiveDepartmentsOf(db: DbClient, venueId: string, departmentIds: string[]) {
  return db.department.count({ where: { venueId, archivedAt: null, id: { in: departmentIds } } });
}

export async function findSpecialDay(
  db: DbClient,
  venue: SpecialDayVenueKey,
  id: string,
): Promise<StoredSpecialDay | null> {
  const row = await db.specialDay.findFirst({ where: { id, venueId: venue.id }, select: specialDayColumns });
  return row && storedSpecialDayOfRow(db, venue, row);
}

export async function findSpecialDayOnDate(
  db: DbClient,
  venue: SpecialDayVenueKey,
  date: string,
  exceptId?: string,
): Promise<StoredSpecialDay | null> {
  const row = await db.specialDay.findFirst({
    where: { venueId: venue.id, date: localDateColumn(date), NOT: exceptId ? { id: exceptId } : {} },
    select: specialDayColumns,
  });
  return row && storedSpecialDayOfRow(db, venue, row);
}

export async function createSpecialDay(
  db: DbClient,
  venue: SpecialDayVenueKey,
  { date, note, periods, departments, repeatsEveryYear, followsBankHoliday }: SpecialDayToSave,
  repeatsUntil: string | null = null,
): Promise<StoredSpecialDay> {
  const row = await db.specialDay.create({
    data: {
      venueId: venue.id,
      date: localDateColumn(date),
      note,
      repeatsEveryYear,
      repeatsUntil: repeatsUntil === null ? null : localDateColumn(repeatsUntil),
      followsBankHoliday,
      periods: { create: periodRows(periods) },
      departments: { create: departmentRows(departments) },
    },
    select: specialDayColumns,
  });
  return storedSpecialDayOfRow(db, venue, row);
}

export async function replaceSpecialDay(
  db: DbClient,
  venue: SpecialDayVenueKey,
  id: string,
  { date, note, periods, departments, repeatsEveryYear, followsBankHoliday }: SpecialDayToSave,
): Promise<StoredSpecialDay> {
  const row = await db.specialDay.update({
    where: { id },
    data: {
      date: localDateColumn(date),
      note,
      repeatsEveryYear,
      repeatsUntil: null,
      followsBankHoliday,
      periods: { deleteMany: {}, create: periodRows(periods) },
      departments: { deleteMany: {}, create: departmentRows(departments) },
    },
    select: specialDayColumns,
  });
  return storedSpecialDayOfRow(db, venue, row);
}

export async function moveSpecialDayTo(db: DbClient, id: string, date: string) {
  await db.specialDay.update({ where: { id }, data: { date: localDateColumn(date) } });
}

export async function stopRepeatingAfter(db: DbClient, id: string, lastDate: string) {
  await db.specialDay.update({ where: { id }, data: { repeatsUntil: localDateColumn(lastDate) } });
}

export async function deleteSpecialDay(db: DbClient, id: string) {
  await db.specialDay.delete({ where: { id } });
}
