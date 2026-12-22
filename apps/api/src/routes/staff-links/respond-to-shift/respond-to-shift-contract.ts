import { shiftResponseRequestSchema, staffLinkShiftPathSchema, staffLinkShiftSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const respondToShiftContract = contract({
  method: 'put',
  path: '/api/staff-links/{token}/shifts/{shiftId}/response',
  access: 'staffLink',
  summary: 'Mark Seen or decline a published Shift through a Staff Link',
  description:
    "Needs no sign-in: the token is the Staff Link, and it is checked before the body is read. The Shift must be one of the published Shifts the Staff Member was last notified of that hasn't started; once it has, the answer is refused with shift_started. The body carries the times the Staff Member saw: when Send Updates has changed the Shift since, the answer is refused with shift_changed and nothing is saved.",
  params: staffLinkShiftPathSchema,
  records: ['publishedShiftOfStaffLinkInPath'],
  body: shiftResponseRequestSchema,
  response: { status: 200, schema: staffLinkShiftSchema },
  errors: { not_found: 404, shift_started: 409, shift_changed: 409 },
});
