export const weekHeadingId = 'week-heading';

export function shiftButtonId(shiftId: string) {
  return `shift-${shiftId}`;
}

type CellAddButtonIdArguments = { staffMemberId: string; day: string };

export function cellAddButtonId({ staffMemberId, day }: CellAddButtonIdArguments) {
  return `add-shift-${staffMemberId}-${day}`;
}

export function rotaRowNameId(staffMemberId: string) {
  return `rota-row-${staffMemberId}`;
}

export function dayEditButtonId(shiftId: string) {
  return `day-edit-${shiftId}`;
}

export function dayAddButtonId(staffMemberId: string) {
  return `day-add-${staffMemberId}`;
}

export const coverRequestsId = 'cover-requests';

export function coverRequestButtonId(shiftId: string) {
  return `cover-request-${shiftId}`;
}
