import {
  apiErrorCode,
  byRoleName,
  ROLE_LIMIT,
  roleNameKey,
  type MergeRole,
  type MoveRole,
  type NewRole,
  type RenameRole,
  type Role,
} from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db, DbClient } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/features/venues/venue-data.js';
import { findActiveDepartment, findFirstActiveDepartment } from '#src/features/departments/department-data.js';
import { moveShiftNeeds } from '#src/features/shift-needs/shift-need-data.js';
import {
  archiveRole,
  countActiveRoles,
  createRole,
  deleteRole,
  findActiveRole,
  findActiveRoles,
  findRoleNamed,
  isUsualRoleOfActiveStaff,
  moveRoleAssignments,
  moveRoleToDepartment,
  renameRole,
  restoreRole,
} from './role-data.js';

export interface RoleKey {
  id: string;
  venueId: string;
}

async function createOrRestoreRole(
  db: DbClient,
  venueId: string,
  departmentId: string,
  name: string,
): Promise<{ ok: true; role: Role } | Refused<'role_name_taken'>> {
  const nameKey = roleNameKey(name);
  const existing = await findRoleNamed(db, venueId, nameKey);
  if (!existing) return { ok: true, role: await createRole(db, venueId, departmentId, name, nameKey) };
  if (!existing.archivedAt) return refuse(apiErrorCode.role_name_taken);
  return { ok: true, role: await restoreRole(db, existing.id, departmentId, name) };
}

async function renameUnlessTaken(
  db: DbClient,
  venueId: string,
  id: string,
  name: string,
): Promise<{ ok: true; role: Role } | Refused<'role_name_taken'>> {
  const nameKey = roleNameKey(name);
  const holder = await findRoleNamed(db, venueId, nameKey);
  if (holder && holder.id !== id) return refuse(apiErrorCode.role_name_taken);
  return { ok: true, role: await renameRole(db, id, name, nameKey) };
}

function findDepartmentForNewRole(db: DbClient, venueId: string, departmentId: string | undefined) {
  return departmentId === undefined
    ? findFirstActiveDepartment(db, venueId)
    : findActiveDepartment(db, venueId, departmentId);
}

export function createRoleService({ db, clock }: { db: Db; clock: Clock }) {
  return {
    async list(venueId: string): Promise<Role[]> {
      return (await findActiveRoles(db, venueId)).sort(byRoleName);
    },

    add(
      venueId: string,
      { name, departmentId }: NewRole,
    ): Promise<{ ok: true; role: Role } | Refused<'not_found' | 'role_name_taken' | 'role_limit_reached'>> {
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venueId);
        const department = await findDepartmentForNewRole(tx, venueId, departmentId);
        if (!department) return refuse(apiErrorCode.not_found);
        if ((await countActiveRoles(tx, venueId)) >= ROLE_LIMIT) return refuse(apiErrorCode.role_limit_reached);
        return createOrRestoreRole(tx, venueId, department.id, name);
      });
    },

    rename(
      { id, venueId }: RoleKey,
      { name }: RenameRole,
    ): Promise<{ ok: true; role: Role } | Refused<'not_found' | 'role_name_taken'>> {
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venueId);
        const role = await findActiveRole(tx, venueId, id);
        if (!role) return refuse(apiErrorCode.not_found);
        return renameUnlessTaken(tx, venueId, role.id, name);
      });
    },

    async merge(
      { id, venueId }: RoleKey,
      { intoRoleId }: MergeRole,
    ): Promise<{ ok: true; role: Role } | Refused<'not_found' | 'invalid_request'>> {
      if (id === intoRoleId) return refuse(apiErrorCode.invalid_request);
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venueId);
        const merged = await findActiveRole(tx, venueId, id);
        const kept = await findActiveRole(tx, venueId, intoRoleId);
        if (!merged || !kept) return refuse(apiErrorCode.not_found);
        if (merged.departmentId !== kept.departmentId) return refuse(apiErrorCode.invalid_request);
        await moveRoleAssignments(tx, venueId, merged.id, kept.id);
        await moveShiftNeeds(tx, venueId, merged.id, kept.id);
        await deleteRole(tx, merged.id);
        return { ok: true, role: kept };
      });
    },

    move({ id, venueId }: RoleKey, { departmentId }: MoveRole): Promise<{ ok: true; role: Role } | Refused<'not_found'>> {
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venueId);
        const role = await findActiveRole(tx, venueId, id);
        const department = await findActiveDepartment(tx, venueId, departmentId);
        if (!role || !department) return refuse(apiErrorCode.not_found);
        return { ok: true, role: await moveRoleToDepartment(tx, role.id, department.id) };
      });
    },

    async archive({ id, venueId }: RoleKey): Promise<{ ok: true } | Refused<'not_found' | 'role_is_usual_role'>> {
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venueId);
        const role = await findActiveRole(tx, venueId, id);
        if (!role) return refuse(apiErrorCode.not_found);
        if (await isUsualRoleOfActiveStaff(tx, role.id)) return refuse(apiErrorCode.role_is_usual_role);
        await archiveRole(tx, role.id, clock.now());
        return { ok: true };
      });
    },
  };
}

export type RoleService = ReturnType<typeof createRoleService>;
