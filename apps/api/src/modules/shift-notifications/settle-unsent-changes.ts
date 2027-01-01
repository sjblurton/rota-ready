import { rotaStatus } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import { findShiftsOfPublishedRotasOfDepartment, writeSentUpdate } from './shift-notification-data.js';
import { sentUpdateOf } from './shift-notification.js';

export async function settleUnsentChangesOfDepartment(tx: Prisma.TransactionClient, departmentId: string) {
  const shifts = await findShiftsOfPublishedRotasOfDepartment(tx, departmentId);
  for (const shift of shifts) {
    const update = sentUpdateOf(shift, rotaStatus.published);
    if (update) {
      await writeSentUpdate(tx, shift.id, update);
    }
  }
}
