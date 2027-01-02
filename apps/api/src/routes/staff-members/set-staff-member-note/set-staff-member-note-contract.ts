import { staffMemberNoteRequestSchema, staffMemberPathSchema, staffMemberSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const setStaffMemberNoteContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/note',
  access: 'venueOwner',
  summary: "Set or clear an active Staff Member's note",
  description:
    'The body carries the version the person saw: when anything of the Staff Member has been saved since, the save is refused with staff_member_out_of_date and nothing is saved. A body with no version saves as before.',
  params: staffMemberPathSchema,
  records: ['activeStaffMemberInPath'],
  body: staffMemberNoteRequestSchema,
  response: { status: 200, schema: staffMemberSchema },
  errors: { not_found: 404, staff_member_out_of_date: 409 },
});
