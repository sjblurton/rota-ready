import { localDateOf } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type RefObject } from 'react';
import {
  dayAddButtonId,
  dayEditButtonId,
} from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type UseDaySheetDialogsArguments = {
  rotaRef: RotaRef;
  date: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
};

function useAddDialog({ rotaRef, date, headingRef }: UseDaySheetDialogsArguments) {
  const [addingStaffMemberId, setAddingStaffMemberId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const { staffMembers, timeZone } = useRotaWeek(rotaRef);
  const queryClient = useQueryClient();
  const focusTargets = useRotaFocusTargets();
  const staffMemberId = addingStaffMemberId;

  function focusAfterAdd(event: Event) {
    const shifts = queryClient.getQueryData(rotaQuery(rotaRef).queryKey)?.shifts ?? [];
    const added = shifts.find(
      (shift) => shift.staffMemberId === staffMemberId && localDateOf(new Date(shift.startsAt), timeZone) === date,
    );
    const target =
      (added && focusTargets.find(dayEditButtonId(added.id))) ||
      (staffMemberId && focusTargets.find(dayAddButtonId(staffMemberId))) ||
      headingRef.current;
    event.preventDefault();
    target?.focus();
  }

  return {
    addingStaffMember: staffMembers.find(({ id }) => id === addingStaffMemberId),
    isAddOpen,
    startAdding(id: string) {
      setAddingStaffMemberId(id);
      setIsAddOpen(true);
    },
    changeAddOpen: setIsAddOpen,
    focusAfterAdd,
  };
}

export function useDaySheetDialogs(arguments_: UseDaySheetDialogsArguments) {
  return useAddDialog(arguments_);
}
