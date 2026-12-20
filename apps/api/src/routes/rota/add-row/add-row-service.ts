import { apiErrorCode, type NewRotaRow } from '@rota-ready/shared';
import { RotaHistoryKind, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findActiveRole } from '#src/modules/roles/role-data.js';
import { recordRotaHistory } from '#src/modules/rota-history/rota-history.js';
import { addRotaRows, findOrStartRota, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { addStaffMemberRole, lockActiveStaffMemberUntilCommit } from '#src/modules/staff-members/staff-member-data.js';

type CreateAddRowServiceArguments = { db: Db; clock: Clock };

type AddRowArguments = {
  venue: Venue;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
  row: NewRotaRow;
};

export function createAddRowService({ db, clock }: CreateAddRowServiceArguments) {
  return async function addRow({
    venue,
    userId,
    department,
    weekStart,
    row: { staffMemberId, roleId },
  }: AddRowArguments): Promise<Refused<'not_found'> | { ok: true }> {
    return db.$transaction(async (tx) => {
      if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
        return refuse(apiErrorCode.not_found);
      }
      if (roleId) {
        const role = await findActiveRole(tx, { venueId: venue.id, id: roleId });
        if (role?.departmentId !== department.id) {
          return refuse(apiErrorCode.not_found);
        }
      }
      const rota = await findOrStartRota(tx, department, weekStart);
      const added = await addRotaRows(tx, rota.id, [staffMemberId]);
      if (added.count === 1) {
        await recordRotaHistory(tx, clock.now(), {
          venueId: venue.id,
          rotaId: rota.id,
          userId,
          kind: RotaHistoryKind.row_added,
          staffMemberId,
        });
      }
      if (roleId) {
        await addStaffMemberRole(tx, { staffMemberId, roleId });
      }
      return { ok: true as const };
    });
  };
}

export type AddRowService = ReturnType<typeof createAddRowService>;
