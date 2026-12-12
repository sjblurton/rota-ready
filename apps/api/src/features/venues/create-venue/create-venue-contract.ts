import { createVenueRequestSchema, venueSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const createVenueContract = contract({
  method: 'post',
  path: '/api/venues',
  access: 'user',
  summary: 'Create a Venue owned by the signed-in User',
  description: 'The Venue starts with one Department. A User who is already a member of a Venue cannot create another.',
  body: createVenueRequestSchema,
  response: { status: 201, schema: venueSchema },
  errors: { venue_already_exists: 409 },
});
