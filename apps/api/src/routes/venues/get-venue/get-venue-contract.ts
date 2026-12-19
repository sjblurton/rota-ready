import { venuePathSchema, venueSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getVenueContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}',
  access: 'venueViewer',
  summary: 'Get a Venue',
  description:
    "The Venue as the signed-in member sees it, with their role. A Manager's Venue is closed to them unless it is on Pro.",
  params: venuePathSchema,
  response: { status: 200, schema: venueSchema },
  errors: {},
});
