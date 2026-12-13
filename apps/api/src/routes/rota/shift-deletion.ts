import type { Prisma, Shift } from '#src/generated/prisma/client.js';
import { hardDeleteShift, softDeleteShift } from './shift-notification-data.js';
import { deletionOf, shiftDeletion } from './shift-notification.js';

export async function deleteShift(tx: Prisma.TransactionClient, shift: Shift, now: Date) {
  if (deletionOf(shift) === shiftDeletion.soft) await softDeleteShift(tx, shift.id, now);
  else await hardDeleteShift(tx, shift.id);
}
