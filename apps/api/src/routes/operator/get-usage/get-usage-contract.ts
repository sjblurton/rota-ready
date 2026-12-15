import { usageSummarySchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getUsageContract = contract({
  method: 'get',
  path: '/api/operator/usage',
  access: 'operator',
  summary: 'Count the named events and page views over the last 7 and 30 days, across every Venue',
  response: { status: 200, schema: usageSummarySchema },
  errors: {},
});
