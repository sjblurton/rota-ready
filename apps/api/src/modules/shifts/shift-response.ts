import { rotaStatus as sharedRotaStatus, shiftResponse, shiftSchema, type ShownShiftTimes } from '@rota-ready/shared';
import type { RotaStatus } from '#src/generated/prisma/client.js';
import type { RefusedWithDetails } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { NotifiedShiftTimes, ShiftWithDepartment, ShiftWithRole } from './shift-data.js';
import { notificationOf } from '#src/modules/shift-notifications/shift-notification.js';
import type { SavedShiftResult } from './shift-check.js';
import { isAskedForCover, isCoverStillAsked } from './cover-request.js';

type AnswerColumns = Pick<ShiftWithRole, 'response' | 'respondedAt' | 'coverAskedAt' | 'coverReason'>;

export function answerFields(shift: AnswerColumns, hasStarted: boolean) {
  const { response, coverReason } = shift;
  if (hasStarted || !isAskedForCover(shift)) {
    return { response };
  }
  return { response, coverRequest: { reason: coverReason } };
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
  const { notified, changed } = notificationOf(shift, rotaStatus);
  return shiftSchema.parse({
    ...shiftFields(shift, now),
    ...(changed && { response: shiftResponse.pending }),
    ...(!isCoverStillAsked(shift, rotaStatus) && { coverRequest: undefined }),
    changed,
    ...(changed && !notified && { added: true }),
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

export function toRestWarningShift(shift: ShiftWithDepartment, departmentId: string) {
  return { ...toShiftTimes(shift), department: shift.departmentId === departmentId ? null : shift.department.name };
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

export function shiftRefusal<Refusal extends ShiftRefusal>(
  refused: Refusal,
): Refused<Refusal['code']> & Pick<RefusedWithDetails, 'details'> {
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
