import type { Shift } from '@rota-ready/shared';

export type ChangedShiftField = 'staffMember' | 'times' | 'role' | 'notes';

type ChangedShiftFieldsArguments = { seen: Shift; now: Shift };

const sameFieldChecks: Record<ChangedShiftField, (a: Shift, b: Shift) => boolean> = {
  staffMember: (a, b) => a.staffMemberId === b.staffMemberId,
  times: (a, b) => a.startsAt === b.startsAt && a.endsAt === b.endsAt && a.untilClose === b.untilClose,
  role: (a, b) => a.roleId === b.roleId,
  notes: (a, b) => (a.notes ?? '') === (b.notes ?? ''),
};

const fieldsInDialogOrder: ChangedShiftField[] = ['staffMember', 'times', 'role', 'notes'];

export function changedShiftFields({ seen, now }: ChangedShiftFieldsArguments) {
  return fieldsInDialogOrder.filter((field) => !sameFieldChecks[field](seen, now));
}

export function onlyTheEndOfAnUntilCloseShiftDiffers({ seen, now }: ChangedShiftFieldsArguments) {
  return seen.untilClose && now.untilClose && seen.startsAt === now.startsAt && seen.endsAt !== now.endsAt;
}
