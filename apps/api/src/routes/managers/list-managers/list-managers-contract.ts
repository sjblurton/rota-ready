import { managerListSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listManagersContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/managers',
  access: 'venueOwner',
  summary: "List the Venue's Managers with their access to each active Department",
  description:
    'A Department with no entry is No access. Works on every plan, so Access kept while the Venue is not on Pro is still listed.',
  params: venuePathSchema,
  response: { status: 200, schema: managerListSchema },
  errors: {},
});
