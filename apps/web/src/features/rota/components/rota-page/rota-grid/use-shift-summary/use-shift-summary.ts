import { formatLocalDate, shiftFormValues, type Shift } from '@rota-ready/shared';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type UseShiftSummaryArguments = { rotaRef: RotaRef; shift: Shift; times: string };

export function useShiftSummary({ rotaRef, shift, times }: UseShiftSummaryArguments) {
  const { knownStaffMembers: staffMembers, timeZone } = useRotaWeek(rotaRef);
  const staffMember = staffMembers.find(({ id }) => id === shift.staffMemberId);
  const { date } = shiftFormValues({ shift, timeZone });
  return { name: staffMember?.name, day: formatLocalDate(date), times };
}
