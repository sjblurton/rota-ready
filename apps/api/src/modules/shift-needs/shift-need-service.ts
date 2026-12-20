import { apiErrorCode, type ShiftNeed } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { DepartmentKey } from '#src/modules/departments/department-data.js';
import { findActiveRole } from '#src/modules/roles/role-data.js';

export type ShiftNeedResult = Refused<'not_found' | 'invalid_request'> | { ok: true; shiftNeed: ShiftNeed };

export async function roleRefusal(
  db: DbClient,
  department: DepartmentKey,
  roleId: string,
): Promise<Refused<'not_found' | 'invalid_request'> | null> {
  const role = await findActiveRole(db, { venueId: department.venueId, id: roleId });
  if (!role) {
    return refuse(apiErrorCode.not_found);
  }
  if (role.departmentId !== department.id) {
    return refuse(apiErrorCode.invalid_request);
  }
  return null;
}

export async function shiftNeedRolesRefusal(
  db: DbClient,
  department: DepartmentKey,
  roleIds: string[],
): Promise<Refused<'not_found' | 'invalid_request'> | null> {
  const distinctRoleIds = new Set(roleIds);
  for (const roleId of distinctRoleIds) {
    const refused = await roleRefusal(db, department, roleId);
    if (refused) {
      return refused;
    }
  }
  return null;
}
