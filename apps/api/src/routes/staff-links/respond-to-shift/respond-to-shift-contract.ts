import { shiftResponseRequestSchema, staffLinkShiftPathSchema, staffLinkShiftSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const respondToShiftContract = contract({
  method: 'put',
  path: '/api/staff-links/{token}/shifts/{shiftId}/response',
  access: 'staffLink',
  summary: 'Confirm or decline a published Shift through a Staff Link',
  description:
    "Needs no sign-in: the token is the Staff Link, and it is checked before the body is read. The Shift must be one of the Staff Member's published Shifts that hasn't started; once it has, the answer is refused with shift_started.",
  params: staffLinkShiftPathSchema,
  records: ['publishedShiftOfStaffLinkInPath'],
  body: shiftResponseRequestSchema,
  response: { status: 200, schema: staffLinkShiftSchema },
  errors: { not_found: 404, shift_started: 409 },
});
