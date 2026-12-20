import { localDateOf, type StaffMember } from '@rota-ready/shared';
import { rotaRowNameId, shiftButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useQueryClient } from '@tanstack/react-query';
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type UseFocusAfterAddShiftArguments = {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: string;
  hasTrigger: boolean;
};

export function useFocusAfterAddShift({ rotaRef, staffMember, day, hasTrigger }: UseFocusAfterAddShiftArguments) {
  const { timeZone } = useRotaWeek(rotaRef);
  const queryClient = useQueryClient();
  return (event: Event) => {
    const shifts = queryClient.getQueryData(rotaQuery(rotaRef).queryKey)?.shifts ?? [];
    const shiftOnTheDay = shifts.find(
      (shift) => shift.staffMemberId === staffMember.id && localDateOf(new Date(shift.startsAt), timeZone) === day,
    );
    if (shiftOnTheDay) {
      event.preventDefault();
      document.getElementById(shiftButtonId(shiftOnTheDay.id))?.focus();
      return;
    }
    if (hasTrigger) {
      return;
    }
    event.preventDefault();
    document.getElementById(rotaRowNameId(staffMember.id))?.focus();
  };
}
