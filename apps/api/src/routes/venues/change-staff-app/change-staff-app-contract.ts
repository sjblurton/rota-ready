import { changeStaffAppRequestSchema, venuePathSchema, venueSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const changeStaffAppContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/staff-app',
  access: 'venueOwner',
  summary: "Change the App letters and App name of a Venue's staff app",
  description: "A value that matches the one made from the Venue's name keeps following the name.",
  params: venuePathSchema,
  body: changeStaffAppRequestSchema,
  response: { status: 200, schema: venueSchema },
  errors: {},
});
