import { apiErrorCode, type MergeRole, type Role } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { moveShiftNeeds } from '#src/modules/shift-needs/shift-need-data.js';
import { findActiveRole } from '#src/modules/roles/role-data.js';
import type { RoleKey } from '#src/modules/roles/role-key.js';
import { deleteRole, moveRoleAssignments } from './merge-role-data.js';

export function createMergeRoleService({ db }: { db: Db }) {
  return async function mergeRole(
    { id, venueId }: RoleKey,
    { intoRoleId }: MergeRole,
  ): Promise<Refused<'not_found' | 'invalid_request'> | { ok: true; role: Role }> {
    if (id === intoRoleId) {
      return refuse(apiErrorCode.invalid_request);
    }
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, venueId);
      const merged = await findActiveRole(tx, { venueId, id });
      const kept = await findActiveRole(tx, { venueId, id: intoRoleId });
      if (!merged || !kept) {
        return refuse(apiErrorCode.not_found);
      }
      if (merged.departmentId !== kept.departmentId) {
        return refuse(apiErrorCode.invalid_request);
      }
      await moveRoleAssignments(tx, { venueId, fromId: merged.id, intoId: kept.id });
      await moveShiftNeeds(tx, { venueId, fromRoleId: merged.id, intoRoleId: kept.id });
      await deleteRole(tx, merged.id);
      return { ok: true, role: kept };
    });
  };
}

export type MergeRoleService = ReturnType<typeof createMergeRoleService>;
