import { unavailableDaysSchema, type UnavailableEveryWeek, type UnavailableEveryWeekRequest } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { timeOfDay, wallClockTime } from '#src/features/opening-hours/opening-hours-data.js';

export interface UnavailableEveryWeekKey {
  id: string;
  staffMemberId: string;
  venueId: string;
}

const unavailableEveryWeekColumns = {
  id: true,
  staffMemberId: true,
  days: true,
  startsAt: true,
  endsAt: true,
} as const;

interface UnavailableEveryWeekRow {
  id: string;
  staffMemberId: string;
  days: string;
  startsAt: Date | null;
  endsAt: Date | null;
}

function unavailableEveryWeekOf({ id, staffMemberId, days, startsAt, endsAt }: UnavailableEveryWeekRow): UnavailableEveryWeek {
  return {
    id,
    staffMemberId,
    days: unavailableDaysSchema.parse(days),
    startsAt: startsAt && wallClockTime(startsAt),
    endsAt: endsAt && wallClockTime(endsAt),
  };
}

export async function findUnavailableEveryWeekOfVenue(db: DbClient, venueId: string): Promise<UnavailableEveryWeek[]> {
  const rows = await db.unavailableEveryWeek.findMany({
    where: { staffMember: { venueId, archivedAt: null } },
    select: unavailableEveryWeekColumns,
  });
  return rows.map(unavailableEveryWeekOf);
}

export async function createUnavailableEveryWeek(
  db: DbClient,
  staffMemberId: string,
  { days, startsAt, endsAt }: UnavailableEveryWeekRequest,
): Promise<UnavailableEveryWeek> {
  return unavailableEveryWeekOf(
    await db.unavailableEveryWeek.create({
      data: {
        staffMemberId,
        days,
        startsAt: startsAt && timeOfDay(startsAt),
        endsAt: endsAt && timeOfDay(endsAt),
      },
      select: unavailableEveryWeekColumns,
    }),
  );
}

export async function deleteUnavailableEveryWeek(db: DbClient, { id, staffMemberId, venueId }: UnavailableEveryWeekKey) {
  const { count } = await db.unavailableEveryWeek.deleteMany({
    where: { id, staffMemberId, staffMember: { venueId, archivedAt: null } },
  });
  return count === 1;
}
