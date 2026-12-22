import { confirmedShiftsSchema, confirmShownShiftsRequestSchema, staffLinkPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const confirmShownShiftsContract = contract({
  method: 'post',
  path: '/api/staff-links/{token}/confirm-shifts',
  access: 'staffLink',
  summary: 'Confirm several published Shifts at once through a Staff Link',
  description:
    "Needs no sign-in: the token is the Staff Link, and it is checked before the body is read. The body lists each Shift with the times the Staff Member saw. A Shift is confirmed only when it is one of the Staff Member's own, still Pending, hasn't started, and still has the times shown. Any other Shift is left as it is and left out of confirmedShiftIds, so the answer is 200 even when none was confirmed. All the Shifts are decided in one transaction.",
  params: staffLinkPathSchema,
  body: confirmShownShiftsRequestSchema,
  response: { status: 200, schema: confirmedShiftsSchema },
  errors: {},
});
