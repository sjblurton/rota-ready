import { venuePathSchema, venueSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getVenueContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}',
  access: 'venueMember',
  summary: 'Get a Venue',
  params: venuePathSchema,
  response: { status: 200, schema: venueSchema },
  errors: {},
});
