import { rolePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const archiveRoleContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/roles/{roleId}/archive',
  access: 'venueMember',
  summary: "Archive a Role that is no active Staff Member's usual Role",
  description: 'Past Shifts keep the archived Role. Adding a Role with the same name restores it.',
  params: rolePathSchema,
  response: { status: 204 },
  errors: { not_found: 404, role_is_usual_role: 409 },
});
