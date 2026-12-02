import { byOpeningTime, type SpecialDayRequest, type SpecialDayRule } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { timeOfDay, wallClockTime } from '#src/features/opening-hours/opening-hours-data.js';

const specialDayColumns = {
  id: true,
  date: true,
  note: true,
  repeatsEveryYear: true,
  repeatsUntil: true,
  periods: { select: { opensAt: true, closesAt: true } },
} as const;

interface SpecialDayRow {
  id: string;
  date: Date;
  note: string | null;
  repeatsEveryYear: boolean;
  repeatsUntil: Date | null;
  periods: { opensAt: Date; closesAt: Date }[];
}

export interface StoredSpecialDay extends SpecialDayRule {
  id: string;
  note: string | null;
  repeatsEveryYear: boolean;
  repeatsUntil: string | null;
}

function localDateColumn(localDate: string): Date {
  return new Date(`${localDate}T00:00:00Z`);
}

function localDateOfColumn(column: Date): string {
  return column.toISOString().slice(0, 10);
}

function storedSpecialDayOf({ id, date, note, repeatsEveryYear, repeatsUntil, periods }: SpecialDayRow): StoredSpecialDay {
  return {
    id,
    date: localDateOfColumn(date),
    note,
    repeatsEveryYear,
    repeatsUntil: repeatsUntil && localDateOfColumn(repeatsUntil),
    periods: periods
      .map(({ opensAt, closesAt }) => ({ opensAt: wallClockTime(opensAt), closesAt: wallClockTime(closesAt) }))
      .sort(byOpeningTime),
  };
}

function periodRows(periods: SpecialDayRequest['periods']) {
  return periods.map(({ opensAt, closesAt }) => ({ opensAt: timeOfDay(opensAt), closesAt: timeOfDay(closesAt) }));
}

function stillRepeatingOn(fromDate: string) {
  return { repeatsEveryYear: true, OR: [{ repeatsUntil: null }, { repeatsUntil: { gte: localDateColumn(fromDate) } }] };
}

export async function findSpecialDaysFrom(db: DbClient, venueId: string, fromDate: string): Promise<StoredSpecialDay[]> {
  const rows = await db.specialDay.findMany({
    where: {
      venueId,
      OR: [{ repeatsEveryYear: false, date: { gte: localDateColumn(fromDate) } }, stillRepeatingOn(fromDate)],
    },
    select: specialDayColumns,
  });
  return rows.map(storedSpecialDayOf);
}

export async function findRepeatingSpecialDaysFrom(
  db: DbClient,
  venueId: string,
  fromDate: string,
): Promise<StoredSpecialDay[]> {
  const rows = await db.specialDay.findMany({
    where: { venueId, ...stillRepeatingOn(fromDate) },
    select: specialDayColumns,
  });
  return rows.map(storedSpecialDayOf);
}

export async function findSpecialDayCloses(db: DbClient, venueId: string): Promise<SpecialDayRule[]> {
  const rows = await db.specialDay.findMany({ where: { venueId }, select: specialDayColumns });
  return rows
    .map(storedSpecialDayOf)
    .map(({ date, periods, repeatsEveryYear, repeatsUntil }) => ({ date, periods, repeatsEveryYear, repeatsUntil }));
}

export async function findSpecialDay(db: DbClient, venueId: string, id: string): Promise<StoredSpecialDay | null> {
  const row = await db.specialDay.findFirst({ where: { id, venueId }, select: specialDayColumns });
  return row && storedSpecialDayOf(row);
}

export async function findSpecialDayOnDate(
  db: DbClient,
  venueId: string,
  date: string,
  exceptId?: string,
): Promise<StoredSpecialDay | null> {
  const row = await db.specialDay.findFirst({
    where: { venueId, date: localDateColumn(date), NOT: exceptId ? { id: exceptId } : {} },
    select: specialDayColumns,
  });
  return row && storedSpecialDayOf(row);
}

export async function createSpecialDay(
  db: DbClient,
  venueId: string,
  { date, note, periods, repeatsEveryYear }: SpecialDayRequest,
  repeatsUntil: string | null = null,
): Promise<StoredSpecialDay> {
  return storedSpecialDayOf(
    await db.specialDay.create({
      data: {
        venueId,
        date: localDateColumn(date),
        note,
        repeatsEveryYear,
        repeatsUntil: repeatsUntil === null ? null : localDateColumn(repeatsUntil),
        periods: { create: periodRows(periods) },
      },
      select: specialDayColumns,
    }),
  );
}

export async function replaceSpecialDay(
  db: DbClient,
  id: string,
  { date, note, periods, repeatsEveryYear }: SpecialDayRequest,
): Promise<StoredSpecialDay> {
  return storedSpecialDayOf(
    await db.specialDay.update({
      where: { id },
      data: {
        date: localDateColumn(date),
        note,
        repeatsEveryYear,
        repeatsUntil: null,
        periods: { deleteMany: {}, create: periodRows(periods) },
      },
      select: specialDayColumns,
    }),
  );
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
