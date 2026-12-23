import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

type UseWeekShiftsArguments = { rotaRef: RotaRef; staffMemberId: string };

export function useWeekShifts({ rotaRef, staffMemberId }: UseWeekShiftsArguments) {
  const isPhone = usePhoneLayout();
  const { shifts, timeZone } = useRotaWeek(rotaRef);
  const { times } = useShiftTimesFormat(timeZone);
  const theirs = shifts
    .filter((shift) => shift.staffMemberId === staffMemberId)
    .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { isPhone, theirs, timeZone, times };
}
