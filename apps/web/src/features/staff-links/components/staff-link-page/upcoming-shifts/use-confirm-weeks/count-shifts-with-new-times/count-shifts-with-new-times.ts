import type { StaffLinkShift } from '@rota-ready/shared';

type ShownShift = Pick<StaffLinkShift, 'id' | 'startsAt' | 'endsAt' | 'untilClose'>;

function showsSameTimes(a: ShownShift, b: ShownShift) {
  if (a.startsAt !== b.startsAt || a.untilClose !== b.untilClose) {
    return false;
  }
  return a.untilClose || a.endsAt === b.endsAt;
}

type CountShiftsWithNewTimesArguments = { sent: ShownShift[]; confirmedShiftIds: string[]; now: ShownShift[] };

export function countShiftsWithNewTimes({ sent, confirmedShiftIds, now }: CountShiftsWithNewTimesArguments) {
  return sent.filter((shift) => {
    const current = now.find(({ id }) => id === shift.id);
    return !confirmedShiftIds.includes(shift.id) && current && !showsSameTimes(shift, current);
  }).length;
}
