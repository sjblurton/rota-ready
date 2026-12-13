import { renameVenueRequestSchema, venuePathSchema, venueSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const renameVenueContract = contract({
  method: 'patch',
  path: '/api/venues/{venueId}',
  access: 'venueMember',
  summary: 'Rename a Venue',
  params: venuePathSchema,
  body: renameVenueRequestSchema,
  response: { status: 200, schema: venueSchema },
  errors: {},
});
