import { departmentWeekShiftPathSchema, weekShiftPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const deleteShiftContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shifts/{shiftId}',
  access: 'venueMember',
  summary: "Delete a Shift from a Department's Rota",
  description:
    'A Shift that staff were already told about is kept as removed until the next update is sent; any other Shift is deleted for good.',
  params: departmentWeekShiftPathSchema,
  response: { status: 204 },
  errors: { not_found: 404 },
});

export const deleteShiftInFirstDepartmentContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/rotas/{weekStart}/shifts/{shiftId}',
  access: 'venueMember',
  summary: "Delete a Shift from the Venue's first Department's Rota, as before Departments",
  description: "Kept for clients that predate Departments. It deletes a Shift of the Venue's first active Department.",
  params: weekShiftPathSchema,
  response: { status: 204 },
  errors: { not_found: 404 },
});
