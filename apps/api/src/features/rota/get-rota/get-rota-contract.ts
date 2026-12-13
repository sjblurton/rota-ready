import { departmentWeekPathSchema, rotaSchema, weekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getRotaContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}',
  access: 'venueMember',
  summary: "Get a Department's Rota for a Week",
  description:
    "Opens the Week's Rota if it was never opened, then lists its rows, Shifts, warnings, closed days, Bank Holidays and every Department's closing times. An archived Department's Rota can still be read.",
  params: departmentWeekPathSchema,
  response: { status: 200, schema: rotaSchema },
  errors: { not_found: 404 },
});

export const getRotaInFirstDepartmentContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/rotas/{weekStart}',
  access: 'venueMember',
  summary: "Get the Venue's first Department's Rota for a Week, as before Departments",
  description: "Kept for clients that predate Departments. It reads the Rota of the Venue's first active Department.",
  params: weekPathSchema,
  response: { status: 200, schema: rotaSchema },
  errors: {},
});
