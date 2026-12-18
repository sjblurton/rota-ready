import { RotaStatus, type Prisma } from '#src/generated/prisma/client.js';
import { lockPublishedRotasOfDepartmentUntilCommit } from '#src/modules/rotas/rota-data.js';
import { findShiftsOfPublishedRotasOfDepartment, writeSentUpdate } from './shift-notification-data.js';
import { sentUpdateOf } from './shift-notification.js';

export async function settleUnsentChangesOfDepartment(tx: Prisma.TransactionClient, departmentId: string) {
  await lockPublishedRotasOfDepartmentUntilCommit(tx, departmentId);
  const shifts = await findShiftsOfPublishedRotasOfDepartment(tx, departmentId);
  for (const shift of shifts) {
    const update = sentUpdateOf(shift, RotaStatus.published);
    if (update) await writeSentUpdate(tx, shift.id, update);
  }
}
