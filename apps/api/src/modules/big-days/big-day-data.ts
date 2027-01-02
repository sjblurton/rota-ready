import { rotaStatus } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { localDateColumn, localDateOfColumn } from '#src/lib/local-date-column.js';
import { isCoverStillAsked } from '#src/modules/shifts/cover-request.js';

export interface TeamKey {
  venueId: string;
  staffMemberIds: string[];
}

type DateRange = { from: string; to: string };

type FindPublishedWeeksListingArguments = TeamKey & { weeks: DateRange };

export async function findPublishedWeeksListing(
  db: DbClient,
  { venueId, staffMemberIds, weeks }: FindPublishedWeeksListingArguments,
) {
  const rows = await db.rotaRow.findMany({
    where: {
      staffMemberId: { in: staffMemberIds },
      rota: {
        venueId,
        status: rotaStatus.published,
        weekStart: { gte: localDateColumn(weeks.from), lte: localDateColumn(weeks.to) },
      },
    },
    select: { staffMemberId: true, rota: { select: { weekStart: true } } },
  });
  return rows.map(({ staffMemberId, rota }) => ({ staffMemberId, weekStart: localDateOfColumn(rota.weekStart) }));
}

type FindShiftsWorkedArguments = TeamKey & { startingBetween: { from: Date; to: Date } };

export async function findShiftsWorked(
  db: DbClient,
  { venueId, staffMemberIds, startingBetween }: FindShiftsWorkedArguments,
) {
  const shifts = await db.shift.findMany({
    where: {
      staffMemberId: { in: staffMemberIds },
      venueId,
      deletedAt: null,
      rota: { status: rotaStatus.published },
      startsAt: { gte: startingBetween.from, lt: startingBetween.to },
    },
    include: { rota: { select: { status: true } } },
  });
  return shifts.filter((shift) => !isCoverStillAsked(shift, shift.rota.status));
}
