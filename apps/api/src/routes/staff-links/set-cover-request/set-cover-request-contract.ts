import { coverRequestBodySchema, staffLinkShiftPathSchema, staffLinkShiftSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const setCoverRequestContract = contract({
  method: 'put',
  path: '/api/staff-links/{token}/shifts/{shiftId}/cover-request',
  access: 'staffLink',
  summary: 'Ask for cover on a published Shift, or take the request back, through a Staff Link',
  description:
    "Needs no sign-in: the token is the Staff Link, and it is checked before the body is read. The Shift stays the Staff Member's, and the answer they had before is kept, so taking the request back restores it. The Shift must be one of the published Shifts the Staff Member was last notified of that hasn't started; once it has, the call is refused with shift_started and an open request no longer shows. The body carries the times the Staff Member saw: when Send Updates has changed the Shift since, the call is refused with shift_changed and nothing is saved.",
  params: staffLinkShiftPathSchema,
  records: ['publishedShiftOfStaffLinkInPath'],
  body: coverRequestBodySchema,
  response: { status: 200, schema: staffLinkShiftSchema },
  errors: { not_found: 404, shift_started: 409, shift_changed: 409 },
});
