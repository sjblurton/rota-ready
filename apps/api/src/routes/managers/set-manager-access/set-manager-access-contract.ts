import { managerAccessPathSchema, setManagerAccessRequestSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const setManagerAccessContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/managers/{managerId}/access/{departmentId}',
  access: 'venueOwner',
  summary: "Set a Manager's Department Access to one active Department",
  description:
    'No access, Can view or Can edit. The last save wins. Needs a Venue on a plan with Managers. The Owner is never a Manager, so their id is a 404.',
  params: managerAccessPathSchema,
  body: setManagerAccessRequestSchema,
  response: { status: 204 },
  errors: { not_found: 404, not_in_plan: 403 },
});
