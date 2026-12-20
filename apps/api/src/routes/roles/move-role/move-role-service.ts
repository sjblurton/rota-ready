import { apiErrorCode, type MoveRole, type Role } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { findActiveDepartment } from '#src/modules/departments/department-data.js';
import { findActiveRole } from '#src/modules/roles/role-data.js';
import type { RoleKey } from '#src/modules/roles/role-key.js';
import { moveRoleToDepartment } from './move-role-data.js';

export function createMoveRoleService({ db }: { db: Db }) {
  return function moveRole(
    { id, venueId }: RoleKey,
    { departmentId }: MoveRole,
  ): Promise<Refused<'not_found'> | { ok: true; role: Role }> {
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, venueId);
      const role = await findActiveRole(tx, { venueId, id });
      const department = await findActiveDepartment(tx, { venueId, id: departmentId });
      if (!role || !department) {
        return refuse(apiErrorCode.not_found);
      }
      return { ok: true, role: await moveRoleToDepartment(tx, { id: role.id, departmentId: department.id }) };
    });
  };
}

export type MoveRoleService = ReturnType<typeof createMoveRoleService>;
