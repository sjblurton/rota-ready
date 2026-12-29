import { localDateOf, type Shift } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import {
  cellAddButtonId,
  shiftButtonId,
  weekHeadingId,
} from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useSheetHeading } from '@/features/rota/components/rota-page/rota-grid/sheet-heading/sheet-heading';
import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';

type UseFocusAfterClosingArguments = { rotaRef: RotaRef; shift: Shift; onClosed?: (() => void) | undefined };

function useOpening(isOpenOnMount: boolean) {
  const [isOpen, setIsOpen] = useState(isOpenOnMount);
  const [opening, setOpening] = useState(0);
  const openForOwner = useRef(isOpenOnMount);
  const leaveGuard = useLeaveGuard({ onLeave: close });

  function close() {
    openForOwner.current = false;
    setIsOpen(false);
  }

  function changeOpen(isNextOpen: boolean) {
    if (!isNextOpen) {
      leaveGuard.requestLeave();
      return;
    }
    setOpening((previous) => previous + 1);
    openForOwner.current = true;
    setIsOpen(true);
  }

  function isOpenForOwner() {
    return openForOwner.current;
  }

  return { isOpen, opening, changeOpen, close, isOpenForOwner, leaveGuard };
}

function localDayOf({ startsAt }: Shift, timeZone: string) {
  return localDateOf(new Date(startsAt), timeZone);
}

function useCellOfDeletedShift({ rotaRef, shift }: UseFocusAfterClosingArguments) {
  const { timeZone } = useRotaWeek(rotaRef);
  const queryClient = useQueryClient();
  const focusTargets = useRotaFocusTargets();

  return () => {
    const shifts = queryClient.getQueryData(rotaQuery(rotaRef).queryKey)?.shifts ?? [];
    if (shifts.some(({ id }) => id === shift.id)) {
      return;
    }
    const { staffMemberId } = shift;
    const day = localDayOf(shift, timeZone);
    const left = shifts.find((other) => other.staffMemberId === staffMemberId && localDayOf(other, timeZone) === day);
    return (
      (left && focusTargets.find(shiftButtonId(left.id))) ??
      focusTargets.find(cellAddButtonId({ staffMemberId, day })) ??
      focusTargets.find(weekHeadingId)
    );
  };
}

function useFocusAfterClosing({ rotaRef, shift, onClosed }: UseFocusAfterClosingArguments) {
  const trigger = useRef<HTMLButtonElement>(null);
  const sheetHeading = useSheetHeading();
  const cellOfDeletedShift = useCellOfDeletedShift({ rotaRef, shift });

  function focusWhenTriggerIsGone(event: Event) {
    if (trigger.current) {
      return;
    }
    const target = sheetHeading ? sheetHeading.current : cellOfDeletedShift();
    if (!target) {
      return;
    }
    event.preventDefault();
    target.focus();
  }

  function onCloseAutoFocus(event: Event) {
    if (!onClosed) {
      focusWhenTriggerIsGone(event);
      return;
    }
    event.preventDefault();
    onClosed();
  }

  return { trigger, onCloseAutoFocus };
}

type UseEditShiftDialogArguments = UseFocusAfterClosingArguments & { isOpenOnMount: boolean };

export function useEditShiftDialog({ isOpenOnMount, ...closing }: UseEditShiftDialogArguments) {
  const opening = useOpening(isOpenOnMount);
  const focus = useFocusAfterClosing(closing);
  return { ...opening, ...focus };
}
