import { byOpeningTime, type SpecialDay, type SpecialDayRequest, type VenueClose } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { timeOfDay, wallClockTime } from '#src/features/opening-hours/opening-hours-data.js';

const specialDayColumns = {
  id: true,
  date: true,
  note: true,
  periods: { select: { opensAt: true, closesAt: true } },
} as const;

interface SpecialDayRow {
  id: string;
  date: Date;
  note: string | null;
  periods: { opensAt: Date; closesAt: Date }[];
}

function localDateColumn(localDate: string): Date {
  return new Date(`${localDate}T00:00:00Z`);
}

function specialDayOf({ id, date, note, periods }: SpecialDayRow): SpecialDay {
  return {
    id,
    date: date.toISOString().slice(0, 10),
    note,
    periods: periods
      .map(({ opensAt, closesAt }) => ({ opensAt: wallClockTime(opensAt), closesAt: wallClockTime(closesAt) }))
      .sort(byOpeningTime),
  };
}

function periodRows(periods: SpecialDayRequest['periods']) {
  return periods.map(({ opensAt, closesAt }) => ({ opensAt: timeOfDay(opensAt), closesAt: timeOfDay(closesAt) }));
}

export async function findSpecialDaysFrom(db: DbClient, venueId: string, fromDate: string): Promise<SpecialDay[]> {
  const rows = await db.specialDay.findMany({
    where: { venueId, date: { gte: localDateColumn(fromDate) } },
    orderBy: { date: 'asc' },
    select: specialDayColumns,
  });
  return rows.map(specialDayOf);
}

export async function findSpecialDayCloses(db: DbClient, venueId: string): Promise<VenueClose['specialDays']> {
  const rows = await db.specialDay.findMany({ where: { venueId }, select: specialDayColumns });
  return rows.map(specialDayOf).map(({ date, periods }) => ({ date, periods }));
}

export async function findSpecialDay(db: DbClient, venueId: string, id: string): Promise<SpecialDay | null> {
  const row = await db.specialDay.findFirst({ where: { id, venueId }, select: specialDayColumns });
  return row && specialDayOf(row);
}

export async function isSpecialDayDateTaken(
  db: DbClient,
  venueId: string,
  date: string,
  exceptId?: string,
): Promise<boolean> {
  const row = await db.specialDay.findFirst({
    where: { venueId, date: localDateColumn(date), NOT: exceptId ? { id: exceptId } : {} },
    select: { id: true },
  });
  return row !== null;
}

export async function createSpecialDay(
  db: DbClient,
  venueId: string,
  { date, note, periods }: SpecialDayRequest,
): Promise<SpecialDay> {
  return specialDayOf(
    await db.specialDay.create({
      data: { venueId, date: localDateColumn(date), note, periods: { create: periodRows(periods) } },
      select: specialDayColumns,
    }),
  );
}

export async function replaceSpecialDay(
  db: DbClient,
  id: string,
  { date, note, periods }: SpecialDayRequest,
): Promise<SpecialDay> {
  return specialDayOf(
    await db.specialDay.update({
      where: { id },
      data: { date: localDateColumn(date), note, periods: { deleteMany: {}, create: periodRows(periods) } },
      select: specialDayColumns,
    }),
  );
}

export async function deleteSpecialDay(db: DbClient, id: string) {
  await db.specialDay.delete({ where: { id } });
}
