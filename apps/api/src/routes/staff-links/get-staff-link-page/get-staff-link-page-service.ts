import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { hasSeveralActiveDepartments } from '#src/modules/departments/department-data.js';
import {
  findSentRemovalsStartingAfter,
  findShiftsShownToEndingAfter,
} from '#src/modules/shift-notifications/shift-notification-data.js';
import { shownToStaff } from '#src/modules/shift-notifications/shift-notification.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';

type CreateGetStaffLinkPageServiceArguments = { db: Db; clock: Clock };

export function createGetStaffLinkPageService({ db, clock }: CreateGetStaffLinkPageServiceArguments) {
  async function upcomingShiftsOf(staffMember: LinkedStaffMember) {
    const now = clock.now();
    const shifts = await findShiftsShownToEndingAfter(db, staffMember.id, now);
    return shifts.flatMap((shift) => {
      const shown = shownToStaff(shift);
      return shown && shown.endsAt > now ? [shown] : [];
    });
  }

  function showsDepartmentsTo(staffMember: LinkedStaffMember) {
    return hasSeveralActiveDepartments(db, staffMember.venueId);
  }

  async function removedShiftsOf(staffMember: LinkedStaffMember) {
    const taken = await findSentRemovalsStartingAfter(db, staffMember.id, clock.now());
    return taken
      .map(({ shiftId, startsAt, endsAt, untilClose }) => ({ id: shiftId, startsAt, endsAt, untilClose }))
      .toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  }

  return async function getStaffLinkPage(staffMember: LinkedStaffMember) {
    const [shifts, removedShifts, showsDepartments] = await Promise.all([
      upcomingShiftsOf(staffMember),
      removedShiftsOf(staffMember),
      showsDepartmentsTo(staffMember),
    ]);
    return { shifts, removedShifts, showsDepartments };
  };
}

export type GetStaffLinkPageService = ReturnType<typeof createGetStaffLinkPageService>;
