import { departmentWeekPathSchema, newRotaRowSchema, rotaRowSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const addRowContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/rows',
  access: 'departmentEditor',
  summary: "Add a Staff Member's row to a Department's Rota",
  description:
    "Puts the Staff Member on the Week's Rota without a Shift. A Role of the Department in the request also becomes one of the Staff Member's Roles.",
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  body: newRotaRowSchema,
  response: { status: 201, schema: rotaRowSchema },
  errors: { not_found: 404 },
});
