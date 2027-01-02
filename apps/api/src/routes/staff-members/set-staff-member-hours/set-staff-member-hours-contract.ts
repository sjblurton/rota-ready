import { staffMemberHoursRequestSchema, staffMemberPathSchema, staffMemberSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const setStaffMemberHoursContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/hours',
  access: 'venueOwner',
  summary: "Set an active Staff Member's target and maximum weekly hours",
  description:
    'Either may be null for no limit. Hours go in quarter hours, and the target may not be over the maximum. The body carries the version the person saw: when anything of the Staff Member has been saved since, the save is refused with staff_member_out_of_date and nothing is saved. A body with no version saves as before.',
  params: staffMemberPathSchema,
  records: ['activeStaffMemberInPath'],
  body: staffMemberHoursRequestSchema,
  response: { status: 200, schema: staffMemberSchema },
  errors: { not_found: 404, staff_member_out_of_date: 409 },
});
