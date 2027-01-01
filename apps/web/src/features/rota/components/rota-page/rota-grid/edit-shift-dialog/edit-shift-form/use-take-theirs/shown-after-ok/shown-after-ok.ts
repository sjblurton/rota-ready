import type { shiftFormSchema, shiftFormValues } from '@rota-ready/shared';
import type { z } from 'zod';

type SavedValues = ReturnType<typeof shiftFormValues>;

type ShownAfterOkArguments = {
  seen: SavedValues;
  mine: z.input<ReturnType<typeof shiftFormSchema>>;
  theirs: SavedValues;
  rolesOfferedTo: (staffMemberId: string) => string[];
};

export function shownAfterOk({ seen, mine, theirs, rolesOfferedTo }: ShownAfterOkArguments) {
  function mineIfChanged<Field extends 'staffMemberId' | 'date' | 'startTime' | 'notes'>(field: Field) {
    return mine[field] === seen[field] ? theirs[field] : mine[field];
  }
  const end = mine.endTime === seen.endTime && mine.untilClose === seen.untilClose ? theirs : mine;
  const staffMemberId = mineIfChanged('staffMemberId');
  const hasPicked = mine.staffMemberId !== seen.staffMemberId || mine.roleId !== seen.roleId;
  const roleChoices = hasPicked ? [mine.roleId, theirs.roleId] : [theirs.roleId];
  const offered = rolesOfferedTo(staffMemberId);
  return {
    staffMemberId,
    date: mineIfChanged('date'),
    startTime: mineIfChanged('startTime'),
    endTime: end.endTime,
    untilClose: end.untilClose,
    roleId: roleChoices.find((roleId) => offered.some((id) => id === roleId)) ?? '',
    notes: mineIfChanged('notes'),
  };
}
