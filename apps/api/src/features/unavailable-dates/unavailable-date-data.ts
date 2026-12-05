import type { UnavailableDate, UnavailableDateRequest } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn, localDateOfColumn } from '#src/lib/local-date-column.js';

export interface UnavailableDateKey {
  id: string;
  staffMemberId: string;
  venueId: string;
}

const unavailableDateColumns = {
  id: true,
  staffMemberId: true,
  firstDate: true,
  lastDate: true,
  note: true,
} as const;

interface UnavailableDateRow {
  id: string;
  staffMemberId: string;
  firstDate: Date;
  lastDate: Date;
  note: string | null;
}

function unavailableDateOf({ id, staffMemberId, firstDate, lastDate, note }: UnavailableDateRow): UnavailableDate {
  return {
    id,
    staffMemberId,
    firstDate: localDateOfColumn(firstDate),
    lastDate: localDateOfColumn(lastDate),
    note,
  };
}

export async function findUnavailableDatesEndingFrom(
  db: DbClient,
  venueId: string,
  fromDate: string,
): Promise<UnavailableDate[]> {
  const rows = await db.unavailableDate.findMany({
    where: { lastDate: { gte: localDateColumn(fromDate) }, staffMember: { venueId, archivedAt: null } },
    select: unavailableDateColumns,
  });
  return rows.map(unavailableDateOf);
}

export async function createUnavailableDate(
  db: DbClient,
  staffMemberId: string,
  { firstDate, lastDate, note }: UnavailableDateRequest,
): Promise<UnavailableDate> {
  return unavailableDateOf(
    await db.unavailableDate.create({
      data: { staffMemberId, firstDate: localDateColumn(firstDate), lastDate: localDateColumn(lastDate), note },
      select: unavailableDateColumns,
    }),
  );
}

export async function deleteUnavailableDate(db: DbClient, { id, staffMemberId, venueId }: UnavailableDateKey) {
  const { count } = await db.unavailableDate.deleteMany({
    where: { id, staffMemberId, staffMember: { venueId, archivedAt: null } },
  });
  return count === 1;
}
