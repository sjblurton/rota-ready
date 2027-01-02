import {
  departmentWeekShiftPathSchema,
  shiftEditRequestSchema,
  shiftSchema,
  managerShiftSchema,
} from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

const editShiftErrors = {
  not_found: 404,
  invalid_request: 400,
  shift_overlaps: 409,
  shift_overlaps_other_department: 409,
  shift_no_close: 409,
  shift_out_of_date: 409,
} as const;

export const editShiftContract = contract({
  method: 'patch',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shifts/{shiftId}',
  access: 'departmentEditor',
  summary: "Edit a Shift on a Department's Rota",
  description:
    "The Shift keeps its Department, whatever the new Role's Department is. Moving it to another Staff Member or another start or end resets the Staff Member's response to pending. The body carries the version of the Shift the person saw: when the Shift has changed since, the save is refused with shift_out_of_date and nothing is saved. A body with no version saves as before.",
  params: departmentWeekShiftPathSchema,
  records: ['activeDepartmentInPath', 'shiftInPath'],
  body: shiftEditRequestSchema,
  response: { status: 200, schema: shiftSchema, managerSchema: managerShiftSchema },
  errors: editShiftErrors,
});
