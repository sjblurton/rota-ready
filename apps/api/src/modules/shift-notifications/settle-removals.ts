import type { Prisma } from '#src/generated/prisma/client.js';
import { RotaStatus } from '#src/generated/prisma/client.js';
import { findShiftsOfDepartmentNoLongerWithNotified, writeSentUpdate } from './shift-notification-data.js';
import { sentUpdateOf } from './shift-notification.js';

export async function settleRemovalsOfDepartment(tx: Prisma.TransactionClient, departmentId: string) {
  const shifts = await findShiftsOfDepartmentNoLongerWithNotified(tx, departmentId);
  for (const shift of shifts) {
    const update = sentUpdateOf(shift, RotaStatus.published);
    if (update?.removal) await writeSentUpdate(tx, shift.id, update);
  }
}
