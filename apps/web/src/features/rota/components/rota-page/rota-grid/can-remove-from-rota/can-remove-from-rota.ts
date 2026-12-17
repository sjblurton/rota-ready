import type { Shift, StaffMember } from '@rota-ready/shared';

interface RowState {
  removedFromRota: ReadonlySet<string>;
  weekEnded: boolean;
  shifts: Pick<Shift, 'staffMemberId' | 'started'>[];
}

export function canRemoveFromRota(
  staffMember: Pick<StaffMember, 'id'>,
  { removedFromRota, weekEnded, shifts }: RowState,
) {
  const hasStartedShift = shifts.some(({ staffMemberId, started }) => staffMemberId === staffMember.id && started);
  return !removedFromRota.has(staffMember.id) && !weekEnded && !hasStartedShift;
}
