import { unavailableDateListSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listUnavailableDatesContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/unavailable-dates',
  access: 'venueMember',
  summary: "List the Unavailable Dates of the Venue's Staff Members",
  description: 'Only active Staff Members are included.',
  params: venuePathSchema,
  response: { status: 200, schema: unavailableDateListSchema },
  errors: {},
});
