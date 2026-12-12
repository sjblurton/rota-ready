import { newRoleSchema, roleSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const addRoleContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/roles',
  access: 'venueMember',
  summary: 'Add a Role to the Venue',
  description:
    'Without a departmentId the Role goes in the first Department. Adding the name of an archived Role restores that Role.',
  params: venuePathSchema,
  body: newRoleSchema,
  response: { status: 201, schema: roleSchema },
  errors: { not_found: 404, role_name_taken: 409, role_limit_reached: 409 },
});
