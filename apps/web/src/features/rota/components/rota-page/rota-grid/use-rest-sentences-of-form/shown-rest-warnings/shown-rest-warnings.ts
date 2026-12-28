import type { ShortRest } from '@rota-ready/shared';

type ShiftValues = {
  staffMemberId: string;
  date: string;
  startTime: string;
  endTime: string;
  untilClose?: boolean | undefined;
  roleId?: string | null | undefined;
};

export function holdsSavedShift(values: ShiftValues, saved: ShiftValues) {
  return (
    values.staffMemberId === saved.staffMemberId &&
    values.date === saved.date &&
    values.startTime === saved.startTime &&
    values.untilClose === saved.untilClose &&
    values.roleId === saved.roleId &&
    (saved.untilClose === true || values.endTime === saved.endTime)
  );
}

export type ShownRestWarnings = { staffMemberId: string; restWarnings: ShortRest[] };

type ShownRestWarningsArguments = {
  shown: ShownRestWarnings | null;
  staffMemberId: string;
  canBeSaved: boolean;
  answer: ShortRest[] | undefined;
  saved: ShortRest[] | null;
};

export function shownRestWarnings({
  shown,
  staffMemberId,
  canBeSaved,
  answer,
  saved,
}: ShownRestWarningsArguments): ShownRestWarnings {
  if (canBeSaved && answer) {
    return { staffMemberId, restWarnings: answer };
  }
  if (saved) {
    return { staffMemberId, restWarnings: saved };
  }
  if (canBeSaved && shown?.staffMemberId === staffMemberId) {
    return shown;
  }
  return { staffMemberId, restWarnings: [] };
}
