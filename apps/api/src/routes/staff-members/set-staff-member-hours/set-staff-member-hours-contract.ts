import { staffMemberHoursSchema, staffMemberPathSchema, staffMemberSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const setStaffMemberHoursContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/hours',
  access: 'venueMember',
  summary: "Set an active Staff Member's target and maximum weekly hours",
  description:
    'Either may be null for no limit. Hours go in quarter hours, and the target may not be over the maximum.',
  params: staffMemberPathSchema,
  records: ['activeStaffMemberInPath'],
  body: staffMemberHoursSchema,
  response: { status: 200, schema: staffMemberSchema },
  errors: { not_found: 404 },
});
