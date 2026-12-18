import type { ShownShiftTimes } from '@rota-ready/shared';
import { RotaStatus, type Shift } from '#src/generated/prisma/client.js';
import type { NotifiedShiftTimes } from '#src/modules/shifts/shift-data.js';

export interface ShiftNotification {
  notified: NotifiedShiftTimes | null;
  changed: boolean;
  removedFrom: NotifiedShiftTimes | null;
  previous: ShownShiftTimes | null;
}

export interface SentUpdate {
  nowNotified: NotifiedShiftTimes | null;
  notifiedBefore: NotifiedShiftTimes | null;
  removal: NotifiedShiftTimes | null;
}

export const shiftDeletion = { soft: 'soft', hard: 'hard' } as const;

export type ShiftDeletion = (typeof shiftDeletion)[keyof typeof shiftDeletion];

function notifiedOf({
  notifiedStaffMemberId,
  notifiedStartsAt,
  notifiedEndsAt,
  notifiedUntilClose,
}: Shift): NotifiedShiftTimes | null {
  if (notifiedStaffMemberId === null || notifiedStartsAt === null || notifiedEndsAt === null) {
    return null;
  }
  return {
    staffMemberId: notifiedStaffMemberId,
    startsAt: notifiedStartsAt,
    endsAt: notifiedEndsAt,
    untilClose: notifiedUntilClose,
  };
}

function liveTimesOf({ staffMemberId, startsAt, endsAt, untilClose }: Shift): NotifiedShiftTimes {
  return { staffMemberId, startsAt, endsAt, untilClose };
}

function shownEndDiffers(notified: NotifiedShiftTimes, live: NotifiedShiftTimes) {
  if (notified.untilClose || live.untilClose) return notified.untilClose !== live.untilClose;
  return notified.endsAt.getTime() !== live.endsAt.getTime();
}

function differsFromNotified(notified: NotifiedShiftTimes, live: NotifiedShiftTimes) {
  return (
    notified.staffMemberId !== live.staffMemberId ||
    notified.startsAt.getTime() !== live.startsAt.getTime() ||
    shownEndDiffers(notified, live)
  );
}

export function previousShownToStaff(shift: Shift): ShownShiftTimes | null {
  const { notifiedStaffMemberId, previousStaffMemberId, previousStartsAt, previousEndsAt, previousUntilClose } = shift;
  const sentToTheSameStaffMember = notifiedStaffMemberId !== null && previousStaffMemberId === notifiedStaffMemberId;
  if (!sentToTheSameStaffMember || !previousStartsAt || !previousEndsAt) return null;
  return { startsAt: previousStartsAt, endsAt: previousEndsAt, untilClose: previousUntilClose };
}

export function shownToStaff<S extends Shift>(shift: S): S | null {
  const notified = notifiedOf(shift);
  if (!notified) return null;
  const endFollowsClose = notified.untilClose && shift.untilClose;
  return {
    ...shift,
    staffMemberId: notified.staffMemberId,
    startsAt: notified.startsAt,
    endsAt: endFollowsClose ? shift.endsAt : notified.endsAt,
    untilClose: notified.untilClose,
  };
}

export function notificationOf(shift: Shift, rotaStatus: RotaStatus): ShiftNotification {
  const notified = notifiedOf(shift);
  const live = shift.deletedAt === null;
  const changed =
    live &&
    rotaStatus === RotaStatus.published &&
    (notified === null || differsFromNotified(notified, liveTimesOf(shift)));
  const removedFrom = notified !== null && (!live || notified.staffMemberId !== shift.staffMemberId) ? notified : null;
  return { notified, changed, removedFrom, previous: changed ? null : previousShownToStaff(shift) };
}

export function sentUpdateOf(shift: Shift, rotaStatus: RotaStatus): SentUpdate | null {
  const { notified, changed, removedFrom } = notificationOf(shift, rotaStatus);
  if (!changed && !removedFrom) return null;
  return {
    nowNotified: shift.deletedAt === null ? liveTimesOf(shift) : null,
    notifiedBefore: notified,
    removal: removedFrom,
  };
}

export function deletionOf(shift: Shift): ShiftDeletion {
  return notifiedOf(shift) ? shiftDeletion.soft : shiftDeletion.hard;
}
