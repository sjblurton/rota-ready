import { apiErrorCode, weekStartOf } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  deleteRotaRow,
  findOrStartRota,
  findRotaOfWeek,
  hasRotaRow,
  lockRotaUntilCommit,
  startingStaffOf,
  type RotaDepartment,
} from '#src/modules/rotas/rota-data.js';
import { findLiveShiftsOfStaffMemberOnRota } from '#src/modules/shifts/shift-data.js';
import { deleteShift } from '#src/modules/shifts/shift-deletion.js';
import { lockActiveStaffMemberUntilCommit } from '#src/modules/staff-members/staff-member-data.js';

export function createRemoveRowService({ db, clock }: { db: Db; clock: Clock }) {
  return async function removeRow(
    venue: Venue,
    department: RotaDepartment,
    weekStart: string,
    staffMemberId: string,
  ): Promise<{ ok: true } | Refused<'not_found' | 'rota_week_ended' | 'rota_row_shift_started'>> {
    return db.$transaction(async (tx) => {
      const saved = await findRotaOfWeek(tx, department.id, weekStart);
      if (saved) await lockRotaUntilCommit(tx, saved.id);
      if (!(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id }))) {
        return refuse(apiErrorCode.not_found);
      }
      const onRota = saved
        ? await hasRotaRow(tx, saved.id, staffMemberId)
        : (await startingStaffOf(tx, department, weekStart)).includes(staffMemberId);
      if (!onRota) return refuse(apiErrorCode.not_found);
      const now = clock.now();
      if (weekStart < weekStartOf(now, venue.timeZone)) return refuse(apiErrorCode.rota_week_ended);
      const rota = saved ?? (await findOrStartRota(tx, department, weekStart));
      if (!saved) {
        await lockRotaUntilCommit(tx, rota.id);
        if (!(await hasRotaRow(tx, rota.id, staffMemberId))) return refuse(apiErrorCode.not_found);
      }
      const shifts = await findLiveShiftsOfStaffMemberOnRota(tx, rota.id, staffMemberId);
      if (shifts.some(({ startsAt }) => startsAt <= now)) return refuse(apiErrorCode.rota_row_shift_started);
      for (const shift of shifts) await deleteShift(tx, shift, now);
      await deleteRotaRow(tx, rota.id, staffMemberId);
      return { ok: true as const };
    });
  };
}

export type RemoveRowService = ReturnType<typeof createRemoveRowService>;
