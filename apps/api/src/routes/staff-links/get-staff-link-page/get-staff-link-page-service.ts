import type { ShownShiftTimes } from '@rota-ready/shared';
import { RotaStatus } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { hasSeveralActiveDepartments } from '#src/modules/departments/department-data.js';
import {
  findRemovedShiftsStartingAfter,
  findSentRemovalsStartingAfter,
} from '#src/modules/shift-notifications/shift-notification-data.js';
import { notificationOf } from '#src/modules/shift-notifications/shift-notification.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';
import { findPublishedShiftsEndingAfter } from './get-staff-link-page-data.js';

export function createGetStaffLinkPageService({ db, clock }: { db: Db; clock: Clock }) {
  function upcomingShiftsOf(staffMember: LinkedStaffMember) {
    return findPublishedShiftsEndingAfter(db, staffMember.id, clock.now());
  }

  function showsDepartmentsTo(staffMember: LinkedStaffMember) {
    return hasSeveralActiveDepartments(db, staffMember.venueId);
  }

  async function removedShiftsOf(staffMember: LinkedStaffMember) {
    const now = clock.now();
    const [unsent, sent] = await Promise.all([
      findRemovedShiftsStartingAfter(db, staffMember.id, now),
      findSentRemovalsStartingAfter(db, staffMember.id, now),
    ]);
    const removed = new Map<string, ShownShiftTimes>();
    for (const { shiftId, startsAt, endsAt, untilClose } of sent) {
      removed.set(shiftId, { startsAt, endsAt, untilClose });
    }
    for (const shift of unsent) {
      const { removedFrom } = notificationOf(shift, RotaStatus.published);
      if (removedFrom) removed.set(shift.id, removedFrom);
    }
    return [...removed]
      .map(([id, times]) => ({ id, ...times }))
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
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
