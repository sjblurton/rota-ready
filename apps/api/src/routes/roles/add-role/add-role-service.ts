import { apiErrorCode, ROLE_LIMIT, roleNameKey, type NewRole, type Role } from '@rota-ready/shared';
import type { Db, DbClient } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { findActiveDepartment, findFirstActiveDepartment } from '#src/modules/departments/department-data.js';
import { findRoleNamed } from '#src/modules/roles/role-data.js';
import { countActiveRoles, createRole, restoreRole } from './add-role-data.js';

type CreateOrRestoreRoleArguments = { venueId: string; departmentId: string; name: string };

async function createOrRestoreRole(
  db: DbClient,
  { venueId, departmentId, name }: CreateOrRestoreRoleArguments,
): Promise<Refused<'role_name_taken'> | { ok: true; role: Role }> {
  const nameKey = roleNameKey(name);
  const existing = await findRoleNamed(db, { venueId, nameKey });
  if (!existing) {
    return { ok: true, role: await createRole(db, { venueId, departmentId, name, nameKey }) };
  }
  if (!existing.archivedAt) {
    return refuse(apiErrorCode.role_name_taken);
  }
  return { ok: true, role: await restoreRole(db, { id: existing.id, departmentId, name }) };
}

type FindDepartmentForNewRoleArguments = { venueId: string; departmentId: string | undefined };

function findDepartmentForNewRole(db: DbClient, { venueId, departmentId }: FindDepartmentForNewRoleArguments) {
  return departmentId === undefined
    ? findFirstActiveDepartment(db, venueId)
    : findActiveDepartment(db, { venueId, id: departmentId });
}

export function createAddRoleService({ db }: { db: Db }) {
  return function addRole(
    venueId: string,
    { name, departmentId }: NewRole,
  ): Promise<Refused<'not_found' | 'role_name_taken' | 'role_limit_reached'> | { ok: true; role: Role }> {
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, venueId);
      const department = await findDepartmentForNewRole(tx, { venueId, departmentId });
      if (!department) {
        return refuse(apiErrorCode.not_found);
      }
      if ((await countActiveRoles(tx, venueId)) >= ROLE_LIMIT) {
        return refuse(apiErrorCode.role_limit_reached);
      }
      return createOrRestoreRole(tx, { venueId, departmentId: department.id, name });
    });
  };
}

export type AddRoleService = ReturnType<typeof createAddRoleService>;
