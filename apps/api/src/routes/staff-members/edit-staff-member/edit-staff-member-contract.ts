import { staffMemberContactRequestSchema, staffMemberPathSchema, staffMemberSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const editStaffMemberContract = contract({
  method: 'patch',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}',
  access: 'venueOwner',
  summary: "Change an active Staff Member's name, email and phone",
  description:
    "The email is optional and can be removed. When given, it must stay unique among the Venue's active Staff Members. The body carries the version the person saw: when anything of the Staff Member has been saved since, the save is refused with staff_member_out_of_date and nothing is saved. A body with no version saves as before.",
  params: staffMemberPathSchema,
  records: ['activeStaffMemberInPath'],
  body: staffMemberContactRequestSchema,
  response: { status: 200, schema: staffMemberSchema },
  errors: { not_found: 404, staff_member_email_taken: 409, staff_member_out_of_date: 409 },
});
