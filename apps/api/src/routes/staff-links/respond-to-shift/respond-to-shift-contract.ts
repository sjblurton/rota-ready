import { shiftResponseRequestSchema, staffLinkShiftPathSchema, staffLinkShiftSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const respondToShiftContract = contract({
  method: 'put',
  path: '/api/staff-links/{token}/shifts/{shiftId}/response',
  access: 'staffLink',
  summary: 'Mark a published Shift Seen or decline it, for a Staff Link page opened before Ask for cover',
  description:
    "Needs no sign-in: the token is the Staff Link, and it is checked before the body is read. A decline asks for cover, and marking the Shift Seen ends a Cover Request. The Shift must be one of the published Shifts the Staff Member was last notified of that hasn't started; once it has, the answer is refused with shift_started. The body carries the times the Staff Member saw: when Send Updates has changed the Shift since, the answer is refused with shift_changed and nothing is saved.",
  params: staffLinkShiftPathSchema,
  records: ['publishedShiftOfStaffLinkInPath'],
  body: shiftResponseRequestSchema,
  response: { status: 200, schema: staffLinkShiftSchema },
  errors: { not_found: 404, shift_started: 409, shift_changed: 409 },
});
