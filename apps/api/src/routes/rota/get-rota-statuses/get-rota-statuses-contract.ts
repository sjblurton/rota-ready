import { rotaStatusesSchema, weekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getRotaStatusesContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/rotas/{weekStart}/statuses',
  access: 'venueMember',
  summary: "Get each Department's Rota status for a Week",
  description: 'Lists the Venue\'s active Departments, with "draft" for a Department whose Rota was never opened.',
  params: weekPathSchema,
  response: { status: 200, schema: rotaStatusesSchema },
  errors: {},
});
