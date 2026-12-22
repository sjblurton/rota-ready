import { localDateOf } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  dayAddButtonId,
  dayEditButtonId,
  daySheetWorkingHeadingId,
} from '@/features/rota/components/focus-target-ids/focus-target-ids';
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type UseDaySheetDialogsArguments = { rotaRef: RotaRef; date: string };

function useAddDialog({ rotaRef, date }: UseDaySheetDialogsArguments) {
  const [addingStaffMemberId, setAddingStaffMemberId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const { staffMembers, timeZone } = useRotaWeek(rotaRef);
  const queryClient = useQueryClient();
  const staffMemberId = addingStaffMemberId;

  function focusAfterAdd(event: Event) {
    const shifts = queryClient.getQueryData(rotaQuery(rotaRef).queryKey)?.shifts ?? [];
    const added = shifts.find(
      (shift) => shift.staffMemberId === staffMemberId && localDateOf(new Date(shift.startsAt), timeZone) === date,
    );
    const target =
      (added && document.getElementById(dayEditButtonId(added.id))) ||
      (staffMemberId && document.getElementById(dayAddButtonId(staffMemberId))) ||
      document.getElementById(daySheetWorkingHeadingId);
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
