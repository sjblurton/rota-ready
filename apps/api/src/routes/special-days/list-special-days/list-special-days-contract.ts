import { specialDayListSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listSpecialDaysContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/special-days',
  access: 'venueMember',
  summary: "List the Venue's Special Days from today on, sorted by date",
  description: 'A Special Day that repeats every year shows the date it next falls on.',
  params: venuePathSchema,
  response: { status: 200, schema: specialDayListSchema },
  errors: {},
});
