import { memberRole, type MemberRole } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { findRotaOfWeek, hasRotaRow, startingStaffOf, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { hasRoleInDepartment } from '#src/modules/staff-members/staff-member-data.js';

export interface ManagerLimit {
  department: RotaDepartment;
}

type ManagerLimitOfArguments = { role: MemberRole; department: RotaDepartment };

export function managerLimitOf({ role, department }: ManagerLimitOfArguments): ManagerLimit | null {
  return role === memberRole.manager ? { department } : null;
}

type MayPutOnRotaArguments = { limit: ManagerLimit; weekStart: string; staffMemberId: string };

export async function mayPutOnRota(db: DbClient, { limit, weekStart, staffMemberId }: MayPutOnRotaArguments) {
  const { department } = limit;
  if (await hasRoleInDepartment(db, { staffMemberId, departmentId: department.id })) {
    return true;
  }
  const rota = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
  if (rota) {
    return hasRotaRow(db, { rotaId: rota.id, staffMemberId });
  }
  const startingStaff = await startingStaffOf(db, department, weekStart);
  return startingStaff.includes(staffMemberId);
}
