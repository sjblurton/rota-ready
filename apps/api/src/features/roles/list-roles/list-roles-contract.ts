import { roleListSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listRolesContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/roles',
  access: 'venueMember',
  summary: "List the Venue's active Roles, sorted by name",
  description: 'Archived Roles are left out.',
  params: venuePathSchema,
  response: { status: 200, schema: roleListSchema },
  errors: {},
});
