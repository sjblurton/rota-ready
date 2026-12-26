import { RotaHistoryKind } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import type { NotifiedShiftTimes } from '#src/modules/shifts/shift-data.js';

type FindRoleHistoryArguments = { rotaId: string; shiftId: string };

export function findRoleHistory(db: DbClient, { rotaId, shiftId }: FindRoleHistoryArguments) {
  return db.rotaHistoryEntry.findMany({
    where: {
      rotaId,
      OR: [
        { shiftId, kind: RotaHistoryKind.shift_edited },
        {
          kind: {
            in: [RotaHistoryKind.published, RotaHistoryKind.updates_sent, RotaHistoryKind.changes_discarded],
          },
        },
      ],
    },
    orderBy: { occurredAt: 'asc' },
    select: { kind: true, before: true, after: true },
  });
}

type PutShiftBackArguments = NotifiedShiftTimes & { roleId: string | undefined };

export function putShiftBack(
  db: DbClient,
  shiftId: string,
  { staffMemberId, startsAt, endsAt, untilClose, roleId }: PutShiftBackArguments,
) {
  return db.shift.update({
    where: { id: shiftId },
    data: {
      staffMemberId,
      startsAt,
      endsAt,
      untilClose,
      ...(roleId && { roleId }),
      deletedAt: null,
      version: { increment: 1 },
    },
  });
}

export function deleteShiftsAddedSince(db: DbClient, shiftIds: string[]) {
  return db.shift.deleteMany({ where: { id: { in: shiftIds } } });
}
