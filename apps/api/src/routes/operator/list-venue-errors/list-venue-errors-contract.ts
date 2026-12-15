import { errorGroupListSchema, operatorVenuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listVenueErrorsContract = contract({
  method: 'get',
  path: '/api/operator/venues/{venueId}/errors',
  access: 'operator',
  summary: 'List the error groups that happened in one Venue, counting only that Venue, the most recently seen first',
  params: operatorVenuePathSchema,
  response: { status: 200, schema: errorGroupListSchema },
  errors: { not_found: 404 },
});
