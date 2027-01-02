import { apiErrorCode, type NewRotaRow } from '@rota-ready/shared';
import { RotaHistoryKind, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findActiveRole } from '#src/modules/roles/role-data.js';
import { recordRotaHistory } from '#src/modules/rota-history/rota-history.js';
import { addRotaRows, findOrStartRota, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { mayPutOnRota, type ManagerLimit } from '#src/modules/shifts/manager-limit.js';
import { addStaffMemberRole, lockActiveStaffMemberUntilCommit } from '#src/modules/staff-members/staff-member-data.js';
import { shareVenueUntilCommit } from '#src/modules/venues/venue-data.js';

type CreateAddRowServiceArguments = { db: Db; clock: Clock };

type AddRowArguments = {
  venue: Venue;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
  row: NewRotaRow;
  limit: ManagerLimit | null;
};

export function createAddRowService({ db, clock }: CreateAddRowServiceArguments) {
  return async function addRow({
    venue,
    userId,
    department,
    weekStart,
    row: { staffMemberId, roleId },
    limit,
  }: AddRowArguments): Promise<Refused<'not_found'> | { ok: true }> {
    return db.$transaction(async (tx) => {
      await shareVenueUntilCommit(tx, venue.id);
      if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
        return refuse(apiErrorCode.not_found);
      }
      if (limit && !(await mayPutOnRota(tx, { limit, weekStart, staffMemberId }))) {
        return refuse(apiErrorCode.not_found);
      }
      const role = roleId ? await findActiveRole(tx, { venueId: venue.id, id: roleId }) : null;
      if (roleId && role?.departmentId !== department.id) {
        return refuse(apiErrorCode.not_found);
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
