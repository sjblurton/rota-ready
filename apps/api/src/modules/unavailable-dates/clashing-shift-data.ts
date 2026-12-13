import { unavailableClashDays, weekStartOf, type ClashingShift, type StaffMemberUnavailable } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

interface ClashSearch {
  staffMemberId: string;
  timeZone: string;
  notEndedBy: Date;
  startingBefore?: Date;
}

export async function findClashingShifts(
  db: DbClient,
  { staffMemberId, timeZone, notEndedBy, startingBefore }: ClashSearch,
  unavailable: StaffMemberUnavailable,
): Promise<ClashingShift[]> {
  const shifts = await db.shift.findMany({
    where: {
      staffMemberId,
      deletedAt: null,
      endsAt: { gt: notEndedBy },
      ...(startingBefore && { startsAt: { lt: startingBefore } }),
    },
    select: { id: true, departmentId: true, startsAt: true, endsAt: true, untilClose: true },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
  });
  return shifts
    .filter((shift) => unavailableClashDays(shift, unavailable, timeZone).length > 0)
    .map(({ id, departmentId, startsAt, endsAt, untilClose }) => ({
      id,
      departmentId,
      weekStart: weekStartOf(startsAt, timeZone),
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      untilClose,
    }));
}
