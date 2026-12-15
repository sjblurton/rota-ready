import { operatorVenuePathSchema, usageSummarySchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getVenueUsageContract = contract({
  method: 'get',
  path: '/api/operator/venues/{venueId}/usage',
  access: 'operator',
  summary: 'Count the named events and page views over the last 7 and 30 days for one Venue',
  params: operatorVenuePathSchema,
  response: { status: 200, schema: usageSummarySchema },
  errors: { not_found: 404 },
});
