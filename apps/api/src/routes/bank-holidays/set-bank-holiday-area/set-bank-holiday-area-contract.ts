import { bankHolidayAreaRequestSchema, bankHolidaysSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const setBankHolidayAreaContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/bank-holidays',
  access: 'venueOwner',
  summary: "Set the Venue's Bank Holiday area",
  description: "Responds with the new area's upcoming Bank Holidays.",
  params: venuePathSchema,
  body: bankHolidayAreaRequestSchema,
  response: { status: 200, schema: bankHolidaysSchema },
  errors: {},
});
