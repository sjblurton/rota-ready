import { departmentWeekPathSchema, rotaSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getRotaContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}',
  access: 'venueMember',
  summary: "Get a Department's Rota for a Week",
  description:
    "Opens the Week's Rota if it was never opened, then lists its rows, Shifts, warnings, closed days, Bank Holidays and every Department's closing times. An archived Department's Rota can still be read.",
  params: departmentWeekPathSchema,
  records: ['departmentInPathEvenIfArchived'],
  response: { status: 200, schema: rotaSchema },
  errors: { not_found: 404 },
});
