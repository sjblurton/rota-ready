import {
  departmentWeekShiftPathSchema,
  shiftRequestSchema,
  shiftSchema,
  weekShiftPathSchema,
} from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

const editShiftErrors = {
  not_found: 404,
  invalid_request: 400,
  shift_overlaps: 409,
  shift_overlaps_other_department: 409,
  shift_no_close: 409,
} as const;

export const editShiftContract = contract({
  method: 'patch',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shifts/{shiftId}',
  access: 'venueMember',
  summary: "Edit a Shift on a Department's Rota",
  description:
    "The Shift keeps its Department, whatever the new Role's Department is. Moving it to another Staff Member or another start or end resets the Staff Member's response to pending.",
  params: departmentWeekShiftPathSchema,
  body: shiftRequestSchema,
  response: { status: 200, schema: shiftSchema },
  errors: editShiftErrors,
});

export const editShiftInFirstDepartmentContract = contract({
  method: 'patch',
  path: '/api/venues/{venueId}/rotas/{weekStart}/shifts/{shiftId}',
  access: 'venueMember',
  summary: "Edit a Shift on the Venue's first Department's Rota, as before Departments",
  description: "Kept for clients that predate Departments. It edits a Shift of the Venue's first active Department.",
  params: weekShiftPathSchema,
  body: shiftRequestSchema,
  response: { status: 200, schema: shiftSchema },
  errors: editShiftErrors,
});
