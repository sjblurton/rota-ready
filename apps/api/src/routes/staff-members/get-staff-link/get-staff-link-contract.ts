import { staffLinkSchema, staffMemberPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getStaffLinkContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/staff-link',
  access: 'venueMember',
  summary: "Get the token of an active Staff Member's Staff Link",
  description: 'The token goes in the Staff Link page path and in the Staff Link endpoints.',
  params: staffMemberPathSchema,
  response: { status: 200, schema: staffLinkSchema },
  errors: { not_found: 404 },
});
