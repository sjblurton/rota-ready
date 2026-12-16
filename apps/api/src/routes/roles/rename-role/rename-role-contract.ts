import { renameRoleSchema, rolePathSchema, roleSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const renameRoleContract = contract({
  method: 'patch',
  path: '/api/venues/{venueId}/roles/{roleId}',
  access: 'venueMember',
  summary: 'Rename an active Role',
  description: "Staff Members and Shifts keep the Role, so they show the new name, past Weeks' Shifts included.",
  params: rolePathSchema,
  records: ['activeRoleInPath'],
  body: renameRoleSchema,
  response: { status: 200, schema: roleSchema },
  errors: { not_found: 404, role_name_taken: 409 },
});
