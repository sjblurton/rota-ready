import { staffLinkSchema, staffMemberPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const regenerateStaffLinkContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/staff-link/regenerate',
  access: 'venueMember',
  summary: 'Give an active Staff Member a new Staff Link',
  description: 'The old Staff Link stops working at once. Responds with the new token.',
  params: staffMemberPathSchema,
  response: { status: 200, schema: staffLinkSchema },
  errors: { not_found: 404 },
});
