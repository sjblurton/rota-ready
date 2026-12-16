import { staffMemberNoteSchema, staffMemberPathSchema, staffMemberSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const setStaffMemberNoteContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/note',
  access: 'venueMember',
  summary: "Set or clear an active Staff Member's note",
  params: staffMemberPathSchema,
  records: ['activeStaffMemberInPath'],
  body: staffMemberNoteSchema,
  response: { status: 200, schema: staffMemberSchema },
  errors: { not_found: 404 },
});
