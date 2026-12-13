import { venueListSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listVenuesContract = contract({
  method: 'get',
  path: '/api/venues',
  access: 'user',
  summary: 'List the Venues the signed-in User is a member of',
  response: { status: 200, schema: venueListSchema },
  errors: {},
});
