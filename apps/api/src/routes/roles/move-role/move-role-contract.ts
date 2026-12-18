import { moveRoleSchema, rolePathSchema, roleSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const moveRoleContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/roles/{roleId}/move',
  access: 'venueMember',
  summary: 'Move an active Role to another Department',
  params: rolePathSchema,
  records: ['activeRoleInPath'],
  body: moveRoleSchema,
  response: { status: 200, schema: roleSchema },
  errors: { not_found: 404 },
});
