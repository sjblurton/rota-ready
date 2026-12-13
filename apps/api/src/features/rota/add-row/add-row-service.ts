import { apiErrorCode, type NewRotaRow } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findActiveRole } from '#src/features/roles/role-data.js';
import { addRotaRows, findOrStartRota, type RotaDepartment } from '#src/features/rota/rota-data.js';
import { addStaffMemberRole, lockActiveStaffMemberUntilCommit } from '#src/features/staff-members/staff-member-data.js';

export function createAddRowService({ db }: { db: Db }) {
  return async function addRow(
    venue: Venue,
    department: RotaDepartment,
    weekStart: string,
    { staffMemberId, roleId }: NewRotaRow,
  ): Promise<{ ok: true } | Refused<'not_found'>> {
    return db.$transaction(async (tx) => {
      if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
        return refuse(apiErrorCode.not_found);
      }
      if (roleId && (await findActiveRole(tx, venue.id, roleId))?.departmentId !== department.id) {
        return refuse(apiErrorCode.not_found);
      }
      const rota = await findOrStartRota(tx, department, weekStart);
      await addRotaRows(tx, rota.id, [staffMemberId]);
      if (roleId) await addStaffMemberRole(tx, staffMemberId, roleId);
      return { ok: true as const };
    });
  };
}

export type AddRowService = ReturnType<typeof createAddRowService>;
