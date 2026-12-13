import { departmentWeekPathSchema, newRotaRowSchema, rotaRowSchema, weekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const addRowContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/rows',
  access: 'venueMember',
  summary: "Add a Staff Member's row to a Department's Rota",
  description:
    "Puts the Staff Member on the Week's Rota without a Shift. A Role of the Department in the request also becomes one of the Staff Member's Roles.",
  params: departmentWeekPathSchema,
  body: newRotaRowSchema,
  response: { status: 201, schema: rotaRowSchema },
  errors: { not_found: 404 },
});

export const addRowInFirstDepartmentContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/rotas/{weekStart}/rows',
  access: 'venueMember',
  summary: "Add a Staff Member's row to the Venue's first Department's Rota, as before Departments",
  description:
    "Kept for clients that predate Departments. It adds the row to the Rota of the Venue's first active Department.",
  params: weekPathSchema,
  body: newRotaRowSchema,
  response: { status: 201, schema: rotaRowSchema },
  errors: { not_found: 404 },
});
