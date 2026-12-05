import { apiErrorCode, type ShiftNeed, type ShiftNeedRequest } from '@rota-ready/shared';
import type { Db, DbClient } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { DepartmentKey } from '#src/features/departments/department-data.js';
import { findActiveRole } from '#src/features/roles/role-data.js';
import { lockVenueUntilCommit } from '#src/features/venues/venue-data.js';
import {
  createShiftNeed,
  deleteShiftNeed,
  findShiftNeedsOfDepartment,
  updateShiftNeed,
  type ShiftNeedKey,
} from './shift-need-data.js';

type ShiftNeedResult = { ok: true; shiftNeed: ShiftNeed } | Refused<'not_found' | 'invalid_request'>;

async function roleRefusal(
  db: DbClient,
  department: DepartmentKey,
  roleId: string,
): Promise<Refused<'not_found' | 'invalid_request'> | null> {
  const role = await findActiveRole(db, department.venueId, roleId);
  if (!role) return refuse(apiErrorCode.not_found);
  if (role.departmentId !== department.id) return refuse(apiErrorCode.invalid_request);
  return null;
}

export async function shiftNeedRolesRefusal(
  db: DbClient,
  department: DepartmentKey,
  roleIds: string[],
): Promise<Refused<'not_found' | 'invalid_request'> | null> {
  for (const roleId of new Set(roleIds)) {
    const refused = await roleRefusal(db, department, roleId);
    if (refused) return refused;
  }
  return null;
}

export function createShiftNeedService({ db }: { db: Db }) {
  return {
    list(department: DepartmentKey): Promise<ShiftNeed[]> {
      return findShiftNeedsOfDepartment(db, department);
    },

    add(department: DepartmentKey, request: ShiftNeedRequest): Promise<ShiftNeedResult> {
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, department.venueId);
        const refused = await roleRefusal(tx, department, request.roleId);
        if (refused) return refused;
        return { ok: true as const, shiftNeed: await createShiftNeed(tx, department, request) };
      });
    },

    edit(key: ShiftNeedKey, request: ShiftNeedRequest): Promise<ShiftNeedResult> {
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, key.department.venueId);
        const refused = await roleRefusal(tx, key.department, request.roleId);
        if (refused) return refused;
        const shiftNeed = await updateShiftNeed(tx, key, request);
        if (!shiftNeed) return refuse(apiErrorCode.not_found);
        return { ok: true as const, shiftNeed };
      });
    },

    async remove(key: ShiftNeedKey): Promise<{ ok: true } | Refused<'not_found'>> {
      if (!(await deleteShiftNeed(db, key))) return refuse(apiErrorCode.not_found);
      return { ok: true };
    },
  };
}

export type ShiftNeedService = ReturnType<typeof createShiftNeedService>;
