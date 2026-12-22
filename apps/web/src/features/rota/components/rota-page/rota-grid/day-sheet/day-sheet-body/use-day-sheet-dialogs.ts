import { formatShownShiftTimes, localDateOf, type Shift, type ShownShiftTimesFormatOptions } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { dayAddButtonId, dayEditButtonId } from '@/features/rota/components/focus-target-ids/focus-target-ids';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export const workingHeadingId = 'day-sheet-working';

type EditedShift = { shift: Shift; times: string };
type OpenedShift = EditedShift & { opening: number };

function shiftTimesOf({ startsAt, endsAt, untilClose }: Shift, format: ShownShiftTimesFormatOptions) {
  return formatShownShiftTimes({ startsAt: new Date(startsAt), endsAt: new Date(endsAt), untilClose }, format);
}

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
      document.getElementById(workingHeadingId);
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

function useEditDialog(rotaRef: RotaRef) {
  const { shifts, timeZone } = useRotaWeek(rotaRef);
  const { options: shiftTimesFormat } = useShiftTimesFormat(timeZone);
  const [opened, setOpened] = useState<OpenedShift | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const live = shifts.find(({ id }) => id === opened?.shift.id);
  const edited = opened && {
    ...opened,
    ...(live && { shift: live, times: shiftTimesOf(live, shiftTimesFormat) }),
  };

  function focusAfterEdit(event: Event) {
    const target =
      (edited && document.getElementById(dayEditButtonId(edited.shift.id))) ||
      document.getElementById(workingHeadingId);
    event.preventDefault();
    target?.focus();
  }

  return {
    edited,
    isEditOpen: isEditOpen && live !== undefined,
    startEditing(shift: EditedShift) {
      setOpened((previous) => ({ ...shift, opening: (previous?.opening ?? 0) + 1 }));
      setIsEditOpen(true);
    },
    changeEditOpen: setIsEditOpen,
    focusAfterEdit,
  };
}

export function useDaySheetDialogs(arguments_: UseDaySheetDialogsArguments) {
  return { ...useAddDialog(arguments_), ...useEditDialog(arguments_.rotaRef) };
}
