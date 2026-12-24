import { newStaffMemberSchema, staffMemberSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const addStaffMemberContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/staff-members',
  access: 'venueOwner',
  summary: 'Add a Staff Member with their Roles',
  description:
    "Send roleIds, where the first is their usual Role, or roleId for a single Role. Every Role must be one of the Venue's active Roles. The email is optional. When given, it must be unique among the Venue's active Staff Members, and the plan limits how many active Staff Members a Venue has. A Staff Link is made for the new Staff Member.",
  params: venuePathSchema,
  body: newStaffMemberSchema,
  response: { status: 201, schema: staffMemberSchema },
  errors: { not_found: 404, staff_member_email_taken: 409, staff_member_limit_reached: 409 },
});
