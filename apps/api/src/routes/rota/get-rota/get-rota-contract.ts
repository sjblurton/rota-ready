import { departmentWeekPathSchema, rotaSchema, managerRotaSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getRotaContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}',
  access: 'departmentEditor',
  summary: "Get a Department's Rota for a Week",
  description:
    "Opens the Week's Rota if it was never opened, then lists its rows, Shifts, warnings, closed days, Bank Holidays every Department's closing times, and the times of the rows' Shifts in other Departments, with each Department's name and nothing else from its Rota. An archived Department's Rota can still be read.",
  params: departmentWeekPathSchema,
  records: ['departmentInPathEvenIfArchived'],
  response: { status: 200, schema: rotaSchema, managerSchema: managerRotaSchema },
  errors: { not_found: 404 },
});
