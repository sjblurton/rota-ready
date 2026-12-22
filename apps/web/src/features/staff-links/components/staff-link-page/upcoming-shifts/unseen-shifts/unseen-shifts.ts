import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';

export function unseenShifts(shifts: StaffLinkShift[]) {
  return shifts.filter(({ response, started }) => response === shiftResponse.pending && !started);
}
