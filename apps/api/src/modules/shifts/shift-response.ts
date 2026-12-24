import { rotaStatus as sharedRotaStatus, shiftResponse, shiftSchema, type ShownShiftTimes } from '@rota-ready/shared';
import type { RotaStatus } from '#src/generated/prisma/client.js';
import type { RefusedWithDetails } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { NotifiedShiftTimes, ShiftWithRole } from './shift-data.js';
import { notificationOf } from '#src/modules/shift-notifications/shift-notification.js';
import type { SavedShiftResult } from './shift-check.js';
import { isAskedForCover, isNeedingCover } from './cover-request.js';

type AnswerColumns = Pick<ShiftWithRole, 'response' | 'declineReason' | 'respondedAt' | 'coverAskedAt' | 'coverReason'>;

export function answerFields(shift: AnswerColumns, hasStarted: boolean) {
  const { response, declineReason, coverReason } = shift;
  if (!isNeedingCover(shift)) {
    return { response, declineReason: null };
  }
  if (hasStarted) {
    return { response: shiftResponse.confirmed, declineReason: null };
  }
  const reason = isAskedForCover(shift) ? coverReason : declineReason;
  return { response: shiftResponse.declined, declineReason: reason, coverRequest: { reason } };
}

export function shiftFields(shift: ShiftWithRole, now: Date) {
  const { id, version, staffMemberId, startsAt, endsAt, untilClose, roleId, role, departmentId, notes } = shift;
  const hasStarted = startsAt <= now;
  return {
    id,
    version,
    staffMemberId,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    untilClose,
    roleId,
    role: role.name,
    departmentId,
    notes,
    ...answerFields(shift, hasStarted),
    started: hasStarted,
  };
}

type ToShiftArguments = {
  shift: ShiftWithRole;
  rotaStatus: RotaStatus;
  now: Date;
  closeWarnings: { noCloseTime: boolean; notFollowingClose: boolean };
};

export function toShift({
  shift,
  rotaStatus,
  now,
  closeWarnings: { noCloseTime, notFollowingClose },
}: ToShiftArguments) {
  const { changed } = notificationOf(shift, rotaStatus);
  return shiftSchema.parse({
    ...shiftFields(shift, now),
    ...(changed && { response: shiftResponse.pending, declineReason: null, coverRequest: undefined }),
    changed,
    noCloseTime,
    ...(notFollowingClose && { notFollowingClose }),
    ...(shift.draftRunId !== null && rotaStatus === sharedRotaStatus.draft && { drafted: true }),
  });
}

export function toSavedShift(shift: ShiftWithRole, rotaStatus: RotaStatus, now: Date) {
  return toShift({ shift, rotaStatus, now, closeWarnings: { noCloseTime: false, notFollowingClose: false } });
}

export function toShiftTimes({ startsAt, endsAt, untilClose }: ShownShiftTimes) {
  return { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose };
}

export function toRemovedShift({
  id,
  staffMemberId,
  startsAt,
  endsAt,
  untilClose,
}: NotifiedShiftTimes & { id: string }) {
  return { id, staffMemberId, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose };
}

type ShiftRefusal = Exclude<SavedShiftResult, { ok: true }>;

export function shiftRefusal(
  refused: ShiftRefusal,
): Refused<ShiftRefusal['code']> & Pick<RefusedWithDetails, 'details'> {
  if (!('otherDepartmentShift' in refused)) {
    return refused;
  }
  const { department, startsAt, endsAt, untilClose } = refused.otherDepartmentShift;
  return {
    ok: false,
    code: refused.code,
    details: {
      otherDepartmentShift: { department, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose },
    },
  };
}
