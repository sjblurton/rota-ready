import type { StaffLinkPage, StaffLinkShift } from '@rota-ready/shared';

type IsShiftRemovedArguments = { page: StaffLinkPage; shift: StaffLinkShift; fetchedAt: number };

export function isShiftRemoved({ page, shift, fetchedAt }: IsShiftRemovedArguments) {
  return page.shifts.every(({ id }) => id !== shift.id) && Date.parse(shift.endsAt) > fetchedAt;
}
