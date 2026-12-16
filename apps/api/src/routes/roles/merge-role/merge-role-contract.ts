import { mergeRoleSchema, rolePathSchema, roleSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const mergeRoleContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/roles/{roleId}/merge',
  access: 'venueMember',
  summary: 'Merge a Role into another Role in the same Department',
  description:
    "Staff Members, Shifts and Shift Needs move to the kept Role, and the merged Role is deleted. Responds with the kept Role. Merging a Role into itself, or into another Department's Role, is an invalid_request.",
  params: rolePathSchema,
  records: ['activeRoleInPath'],
  body: mergeRoleSchema,
  response: { status: 200, schema: roleSchema },
  errors: { not_found: 404, invalid_request: 400 },
});
