import type { Prisma, Shift } from '#src/generated/prisma/client.js';
import { hardDeleteShift, softDeleteShift } from '#src/modules/shift-notifications/shift-notification-data.js';
import { deletionOf, shiftDeletion } from '#src/modules/shift-notifications/shift-notification.js';

type DeleteShiftArguments = { now: Date; heldVersion?: number | undefined };

export async function deleteShift(
  tx: Prisma.TransactionClient,
  shift: Shift,
  { now, heldVersion }: DeleteShiftArguments,
) {
  if (deletionOf(shift) === shiftDeletion.soft) {
    return softDeleteShift(tx, { id: shift.id, heldVersion, deletedAt: now });
  }
  return hardDeleteShift(tx, { id: shift.id, heldVersion });
}
