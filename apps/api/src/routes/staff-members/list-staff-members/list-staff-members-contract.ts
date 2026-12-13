import { staffMemberListSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listStaffMembersContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/staff-members',
  access: 'venueMember',
  summary: "List the Venue's active Staff Members, sorted by name",
  description: 'Archived Staff Members are left out. Each one lists their Roles, sorted by name.',
  params: venuePathSchema,
  response: { status: 200, schema: staffMemberListSchema },
  errors: {},
});
