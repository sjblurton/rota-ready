import { operatorVenueListSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listVenuesContract = contract({
  method: 'get',
  path: '/api/operator/venues',
  access: 'operator',
  summary: 'List every Venue with its Plan, when it was last active and its events in the last 30 days',
  response: { status: 200, schema: operatorVenueListSchema },
  errors: {},
});
