import { RotaHistoryKind } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import type { NotifiedShiftTimes } from '#src/modules/shifts/shift-data.js';

export function findShiftEdits(db: DbClient, shiftId: string) {
  return db.rotaHistoryEntry.findMany({
    where: { shiftId, kind: RotaHistoryKind.shift_edited },
    orderBy: { occurredAt: 'desc' },
    select: { before: true, after: true },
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
