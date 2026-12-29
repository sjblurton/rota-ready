import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';

export function startedShiftOf({ coverRequest, ...shift }: StaffLinkShift): StaffLinkShift {
  return { ...shift, started: true, ...(coverRequest && { response: shiftResponse.confirmed }) };
}
