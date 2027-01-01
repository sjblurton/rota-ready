import { localDateOf } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { findShiftsOfStaffInWeeks } from '#src/modules/comparisons/comparison-data.js';
import { isCoverStillAsked } from '#src/modules/shifts/cover-request.js';

type FindDatesWorkedArguments = {
  venue: Pick<Venue, 'id' | 'timeZone'>;
  staffMemberIds: string[];
  weeks: { from: string; to: string };
};

export async function findDatesWorked(db: DbClient, { venue, staffMemberIds, weeks }: FindDatesWorkedArguments) {
  const shifts = await findShiftsOfStaffInWeeks(db, { venueId: venue.id, staffMemberIds, weeks });
  const worked = shifts
    .filter((shift) => !isCoverStillAsked(shift, shift.rota.status))
    .map((shift) => ({ id: shift.staffMemberId, date: localDateOf(shift.startsAt, venue.timeZone) }));
  return new Map(
    [...Map.groupBy(worked, ({ id }) => id)].map(([id, days]) => [id, days.map(({ date }) => date)] as const),
  );
}
