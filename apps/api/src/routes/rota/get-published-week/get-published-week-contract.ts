import { publishedWeekSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getPublishedWeekContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/published-week',
  access: 'venueOwner',
  summary: 'Get whether any Week of the Venue has been Published',
  description: 'True once any Department has Published a Rota, for any Week.',
  params: venuePathSchema,
  response: { status: 200, schema: publishedWeekSchema },
  errors: {},
});
