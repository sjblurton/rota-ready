import { staffMemberPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const archiveStaffMemberContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/archive',
  access: 'venueMember',
  summary: 'Archive a Staff Member with no Shifts still to end',
  description: 'Their Staff Link stops working.',
  params: staffMemberPathSchema,
  response: { status: 204 },
  errors: { not_found: 404, staff_member_has_upcoming_shifts: 409 },
});
