import { localDateOf, type Shift } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import {
  cellAddButtonId,
  shiftButtonId,
  weekHeadingId,
} from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { hasLeftItsCell } from '@/features/rota/hooks/shift-forms/shift-forms';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useSheetHeading } from '@/features/rota/components/rota-page/rota-grid/sheet-heading/sheet-heading';

export type UseFocusAfterClosingArguments = { rotaRef: RotaRef; shift: Shift; onClosed?: (() => void) | undefined };

function localDayOf({ startsAt }: Shift, timeZone: string) {
  return localDateOf(new Date(startsAt), timeZone);
}

function useCellOfShift({ rotaRef, shift }: UseFocusAfterClosingArguments) {
  const { timeZone } = useRotaWeek(rotaRef);
  const queryClient = useQueryClient();
  const focusTargets = useRotaFocusTargets();

  function savedShifts() {
    return queryClient.getQueryData(rotaQuery(rotaRef).queryKey)?.shifts ?? [];
  }

  function savedShift() {
    return savedShifts().find(({ id }) => id === shift.id);
  }

  function hasShiftLeft() {
    return hasLeftItsCell({ shift, timeZone }, savedShift());
  }

  function isShiftSaved() {
    return savedShift() !== undefined;
  }

  function leftBehind() {
    const { staffMemberId } = shift;
    const day = localDayOf(shift, timeZone);
    const left = savedShifts().find(
      (other) => other.id !== shift.id && other.staffMemberId === staffMemberId && localDayOf(other, timeZone) === day,
    );
    return (
      (left && focusTargets.find(shiftButtonId(left.id))) ??
      focusTargets.find(cellAddButtonId({ staffMemberId, day })) ??
      focusTargets.find(weekHeadingId)
    );
  }

  return { hasShiftLeft, isShiftSaved, leftBehind };
}

export function useFocusAfterClosing({ rotaRef, shift, onClosed }: UseFocusAfterClosingArguments) {
  const trigger = useRef<HTMLButtonElement>(null);
  const sheetHeading = useSheetHeading();
  const cell = useCellOfShift({ rotaRef, shift });

  function neighbourOfGoneTrigger() {
    if (cell.isShiftSaved()) {
      return undefined;
    }
    return cell.leftBehind();
  }

  function focusWhenShiftHasLeft(event: Event) {
    if (trigger.current && !cell.hasShiftLeft()) {
      return;
    }
    const neighbour = trigger.current ? cell.leftBehind : neighbourOfGoneTrigger;
    const target = sheetHeading ? sheetHeading.current : neighbour();
    if (!target) {
      return;
    }
    event.preventDefault();
    target.focus();
  }

  function onCloseAutoFocus(event: Event) {
    if (!onClosed) {
      focusWhenShiftHasLeft(event);
      return;
    }
    event.preventDefault();
    onClosed();
  }

  return { trigger, onCloseAutoFocus };
}
