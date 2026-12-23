import { localDateOf, type Shift } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import {
  dayAddButtonId,
  dayEditButtonId,
} from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type UseDaySheetDialogsArguments = { rotaRef: RotaRef; date: string };

type OpenAddArguments = { staffMemberId: string; day: string };

function useAddDialog({ rotaRef, date }: UseDaySheetDialogsArguments) {
  const [adding, setAdding] = useState<OpenAddArguments | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const { staffMembers, timeZone } = useRotaWeek(rotaRef);
  const queryClient = useQueryClient();
  const focusTargets = useRotaFocusTargets();
  const heading = useRef<HTMLHeadingElement>(null);

  function focusAfterAdd(event: Event) {
    const shifts = queryClient.getQueryData(rotaQuery(rotaRef).queryKey)?.shifts ?? [];
    const added = shifts.find(
      (shift) =>
        shift.staffMemberId === adding?.staffMemberId && localDateOf(new Date(shift.startsAt), timeZone) === date,
    );
    const target =
      (added && focusTargets.find(dayEditButtonId(added.id))) ||
      (adding && focusTargets.find(dayAddButtonId(adding.staffMemberId))) ||
      heading.current;
    event.preventDefault();
    target?.focus();
  }

  function openAdd({ staffMemberId, day }: OpenAddArguments) {
    setAdding({ staffMemberId, day });
    setIsAddOpen(true);
  }

  function startAddingAnother(saved: Shift) {
    openAdd({ staffMemberId: saved.staffMemberId, day: localDateOf(new Date(saved.startsAt), timeZone) });
  }

  return {
    addingStaffMember: staffMembers.find(({ id }) => id === adding?.staffMemberId),
    addingDay: adding?.day ?? date,
    isAddOpen,
    startAdding(staffMemberId: string) {
      openAdd({ staffMemberId, day: date });
    },
    startAddingAnother,
    changeAddOpen: setIsAddOpen,
    focusAfterAdd,
    heading,
  };
}

export function useDaySheetDialogs(arguments_: UseDaySheetDialogsArguments) {
  return useAddDialog(arguments_);
}
