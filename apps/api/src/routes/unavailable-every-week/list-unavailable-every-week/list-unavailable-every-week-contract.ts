import { unavailableEveryWeekListSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listUnavailableEveryWeekContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/unavailable-every-week',
  access: 'venueMember',
  summary: "List the Unavailable Every Week entries of the Venue's Staff Members",
  description: 'Only active Staff Members are included.',
  params: venuePathSchema,
  response: { status: 200, schema: unavailableEveryWeekListSchema },
  errors: {},
});
