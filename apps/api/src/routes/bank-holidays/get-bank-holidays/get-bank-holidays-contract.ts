import { bankHolidaysSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getBankHolidaysContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/bank-holidays',
  access: 'venueMember',
  summary: "Get the Venue's Bank Holiday area and its upcoming Bank Holidays",
  description:
    "Lists the Bank Holidays in the next 30 days, and at least the next 3, from a copy of gov.uk's list refreshed once a day.",
  params: venuePathSchema,
  response: { status: 200, schema: bankHolidaysSchema },
  errors: {},
});
