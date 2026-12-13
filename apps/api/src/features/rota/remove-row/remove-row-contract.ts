import { departmentWeekRowPathSchema, weekRowPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

const removeRowErrors = { not_found: 404, rota_week_ended: 409, rota_row_shift_started: 409 } as const;

export const removeRowContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/rows/{staffMemberId}',
  access: 'venueMember',
  summary: "Remove a Staff Member's row from a Department's Rota",
  description:
    "Deletes the Staff Member's Shifts of the Week with the row. A Week that has ended, or a Shift that has started, refuses it.",
  params: departmentWeekRowPathSchema,
  response: { status: 204 },
  errors: removeRowErrors,
});

export const removeRowInFirstDepartmentContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/rotas/{weekStart}/rows/{staffMemberId}',
  access: 'venueMember',
  summary: "Remove a Staff Member's row from the Venue's first Department's Rota, as before Departments",
  description:
    "Kept for clients that predate Departments. It removes the row from the Rota of the Venue's first active Department.",
  params: weekRowPathSchema,
  response: { status: 204 },
  errors: removeRowErrors,
});
