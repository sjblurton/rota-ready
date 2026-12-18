import { staffMemberContactSchema, staffMemberPathSchema, staffMemberSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const editStaffMemberContract = contract({
  method: 'patch',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}',
  access: 'venueMember',
  summary: "Change an active Staff Member's name, email and phone",
  description:
    "The email is optional and can be removed. When given, it must stay unique among the Venue's active Staff Members.",
  params: staffMemberPathSchema,
  records: ['activeStaffMemberInPath'],
  body: staffMemberContactSchema,
  response: { status: 200, schema: staffMemberSchema },
  errors: { not_found: 404, staff_member_email_taken: 409 },
});
