import { managerPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const removeManagerContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/managers/{managerId}',
  access: 'venueOwner',
  summary: 'Remove a Manager from the Venue',
  description:
    "Takes the Manager's Venue membership and their Department Access. Their login, the Rotas they made and every Staff Member stay. The Owner can't be removed: their id is a 404. Works on every plan.",
  params: managerPathSchema,
  response: { status: 204 },
  errors: { not_found: 404 },
});
