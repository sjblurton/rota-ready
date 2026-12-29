import type { Shift } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useElementReferences } from '@/lib/use-element-references/use-element-references';
import { useAddAnotherShift } from '../../../use-add-another-shift/use-add-another-shift';

type UseWeekShiftsArguments = { rotaRef: RotaRef; staffMemberId: string };

function useTheirShifts({ rotaRef, staffMemberId }: UseWeekShiftsArguments) {
  const { shifts, timeZone } = useRotaWeek(rotaRef);
  const { times } = useShiftTimesFormat(timeZone);
  const theirs = shifts
    .filter((shift) => shift.staffMemberId === staffMemberId)
    .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { theirs, times };
}

function useAddAnotherFromThisWeek(rotaRef: RotaRef) {
  const { another, addAnotherAfter, closeAnother } = useAddAnotherShift(rotaRef);
  const [editedShiftId, setEditedShiftId] = useState('');
  const focusTargets = useElementReferences();
  const headingRef = useRef<HTMLHeadingElement>(null);

  function addAnother(saved: Shift) {
    setEditedShiftId(saved.id);
    addAnotherAfter(saved);
  }

  function returnFocus(event: Event) {
    event.preventDefault();
    if (!focusTargets.focus(editedShiftId)) {
      headingRef.current?.focus();
    }
  }

  return {
    another,
    addAnother,
    closeAnother,
    returnFocus,
    shiftRef: focusTargets.register,
    headingRef,
  };
}

export function useWeekShifts(arguments_: UseWeekShiftsArguments) {
  const theirShifts = useTheirShifts(arguments_);
  const addingAnother = useAddAnotherFromThisWeek(arguments_.rotaRef);
  return { ...theirShifts, ...addingAnother };
}
