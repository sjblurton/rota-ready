import type { Shift, ShiftRequest } from '@rota-ready/shared';

export function shiftIsAsRequested(shift: Shift, request: ShiftRequest) {
  const hasSameTimes = request.untilClose
    ? shift.untilClose && shift.startsAt === request.startsAt
    : !shift.untilClose && shift.startsAt === request.startsAt && shift.endsAt === request.endsAt;
  return (
    hasSameTimes &&
    shift.staffMemberId === request.staffMemberId &&
    shift.roleId === request.roleId &&
    (shift.notes ?? '') === (request.notes ?? '')
  );
}
