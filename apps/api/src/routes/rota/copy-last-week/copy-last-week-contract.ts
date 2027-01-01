import {
  copyLastWeekResultSchema,
  departmentWeekPathSchema,
  managerCopyLastWeekResultSchema,
} from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const copyLastWeekContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/copy-last-week',
  access: 'departmentEditor',
  summary: "Copy last Week's Shifts into an empty draft Rota",
  description:
    "Copies the Shifts of the Department's Rota one Week earlier, and the Staff Members on it, onto this Week, and lists every other Staff Member who works one of the Department's Roles. It skips the Shifts that no longer fit and reports how many.",
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  response: { status: 200, schema: copyLastWeekResultSchema, managerSchema: managerCopyLastWeekResultSchema },
  errors: { not_found: 404, rota_already_published: 409, rota_has_shifts: 409 },
});
