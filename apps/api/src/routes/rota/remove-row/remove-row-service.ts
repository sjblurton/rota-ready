import { apiErrorCode, weekStartOf, type SeenShift } from '@rota-ready/shared';
import { RotaHistoryKind, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { recordRotaHistory, shiftSnapshotOf } from '#src/modules/rota-history/rota-history.js';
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
import { hasShiftAddedOrChangedSinceSeen } from '#src/modules/shifts/shift-version.js';
import { lockActiveStaffMemberUntilCommit } from '#src/modules/staff-members/staff-member-data.js';
import { shareVenueUntilCommit } from '#src/modules/venues/venue-data.js';

type RotaToRemoveFromArguments = {
  venue: Venue;
  department: RotaDepartment;
  weekStart: string;
  staffMemberId: string;
  now: Date;
};

async function rotaToRemoveFrom(
  db: Db,
  { venue, department, weekStart, staffMemberId, now }: RotaToRemoveFromArguments,
) {
  const saved = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
  if (saved) {
    return saved;
  }
  const startingStaff = await startingStaffOf(db, department, weekStart);
  if (!startingStaff.includes(staffMemberId)) {
    return refuse(apiErrorCode.not_found);
  }
  if (weekStart < weekStartOf(now, venue.timeZone)) {
    return refuse(apiErrorCode.rota_week_ended);
  }
  return findOrStartRota(db, department, weekStart);
}

type CreateRemoveRowServiceArguments = { db: Db; clock: Clock };

type RemoveRowArguments = {
  venue: Venue;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
  staffMemberId: string;
  seenShifts?: SeenShift[] | undefined;
};

export function createRemoveRowService({ db, clock }: CreateRemoveRowServiceArguments) {
  return async function removeRow({
    venue,
    userId,
    department,
    weekStart,
    staffMemberId,
    seenShifts,
  }: RemoveRowArguments): Promise<
    Refused<'not_found' | 'rota_week_ended' | 'rota_row_shift_started' | 'shift_out_of_date'> | { ok: true }
  > {
    const rota = await rotaToRemoveFrom(db, { venue, department, weekStart, staffMemberId, now: clock.now() });
    if ('code' in rota) {
      return rota;
    }
    return db.$transaction(async (tx) => {
      await lockRotaUntilCommit(tx, rota.id);
      await shareVenueUntilCommit(tx, venue.id);
      if (
        !(await lockActiveStaffMemberUntilCommit(tx, { id: staffMemberId, venueId: venue.id })) ||
        !(await hasRotaRow(tx, { rotaId: rota.id, staffMemberId }))
      ) {
        return refuse(apiErrorCode.not_found);
      }
      const now = clock.now();
      if (weekStart < weekStartOf(now, venue.timeZone)) {
        return refuse(apiErrorCode.rota_week_ended);
      }
      const shifts = await findLiveShiftsOfStaffMemberOnRota(tx, { rotaId: rota.id, staffMemberId });
      if (seenShifts && hasShiftAddedOrChangedSinceSeen({ shifts, seenShifts })) {
        return refuse(apiErrorCode.shift_out_of_date);
      }
      if (shifts.some(({ startsAt }) => startsAt <= now)) {
        return refuse(apiErrorCode.rota_row_shift_started);
      }
      for (const shift of shifts) {
        await deleteShift(tx, shift, { now });
      }
      await deleteRotaRow(tx, { rotaId: rota.id, staffMemberId });
      await recordRotaHistory(tx, now, {
        venueId: venue.id,
        rotaId: rota.id,
        userId,
        kind: RotaHistoryKind.row_removed,
        staffMemberId,
        before: { shifts: shifts.map((shift) => ({ shiftId: shift.id, ...shiftSnapshotOf(shift) })) },
      });
      return { ok: true as const };
    });
  };
}

export type RemoveRowService = ReturnType<typeof createRemoveRowService>;
