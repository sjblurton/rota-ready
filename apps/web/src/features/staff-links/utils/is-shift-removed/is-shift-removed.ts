import type { StaffLinkPage } from '@rota-ready/shared';

export function isShiftRemoved({ removedShifts }: StaffLinkPage, shiftId: string | undefined) {
  return removedShifts.some(({ id }) => id === shiftId);
}
