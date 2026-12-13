import { copyLastWeekResultSchema, departmentWeekPathSchema, weekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const copyLastWeekContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/copy-last-week',
  access: 'venueMember',
  summary: "Copy last Week's Shifts into an empty draft Rota",
  description:
    "Copies the Shifts of the Department's Rota one Week earlier, and the Staff Members on it, onto this Week. It skips the Shifts that no longer fit and reports how many.",
  params: departmentWeekPathSchema,
  response: { status: 200, schema: copyLastWeekResultSchema },
  errors: { not_found: 404, rota_already_published: 409, rota_has_shifts: 409 },
});

export const copyLastWeekInFirstDepartmentContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/rotas/{weekStart}/copy-last-week',
  access: 'venueMember',
  summary: "Copy last Week's Shifts into the Venue's first Department's empty draft Rota, as before Departments",
  description:
    "Kept for clients that predate Departments. It copies into the Rota of the Venue's first active Department.",
  params: weekPathSchema,
  response: { status: 200, schema: copyLastWeekResultSchema },
  errors: { rota_already_published: 409, rota_has_shifts: 409 },
});
