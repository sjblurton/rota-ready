import type { Prisma } from '#src/generated/prisma/client.js';
import { findActiveRole } from '#src/modules/roles/role-data.js';
import { findUsualRole } from '#src/modules/staff-members/staff-member-data.js';
import { canWorkShiftRole, findRoleHistory } from '#src/routes/rota/discard-changes/discard-changes-data.js';
import { roleBeforeTheMove } from './role-before-the-move.js';

type RoleToGoBackToArguments = {
  venueId: string;
  departmentId: string;
  rotaId: string;
  shiftId: string;
  staffMemberId: string;
};

export async function roleToGoBackTo(
  tx: Prisma.TransactionClient,
  { venueId, departmentId, rotaId, shiftId, staffMemberId }: RoleToGoBackToArguments,
) {
  const roleId = roleBeforeTheMove(await findRoleHistory(tx, { rotaId, shiftId }), shiftId);
  if (!roleId) {
    return undefined;
  }
  const roleBefore = await findActiveRole(tx, { venueId, id: roleId });
  if (roleBefore?.departmentId === departmentId) {
    return roleBefore.id;
  }
  if (await canWorkShiftRole(tx, { shiftId, staffMemberId })) {
    return undefined;
  }
  const usual = await findUsualRole(tx, staffMemberId);
  return usual?.departmentId === departmentId ? usual.id : undefined;
}
