import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';

const MINIMUM_SHIFTS_TO_CONFIRM_ALL = 2;

export function shiftsToConfirm(shifts: StaffLinkShift[]) {
  return shifts.filter(({ response, started }) => response === shiftResponse.pending && !started);
}

export function canConfirmAll(shifts: StaffLinkShift[]) {
  return shiftsToConfirm(shifts).length >= MINIMUM_SHIFTS_TO_CONFIRM_ALL;
}
