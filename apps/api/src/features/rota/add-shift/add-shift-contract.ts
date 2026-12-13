import { departmentWeekPathSchema, shiftRequestSchema, shiftSchema, weekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

const addShiftErrors = {
  not_found: 404,
  invalid_request: 400,
  shift_overlaps: 409,
  shift_overlaps_other_department: 409,
  shift_no_close: 409,
} as const;

export const addShiftContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shifts',
  access: 'venueMember',
  summary: "Add a Shift to a Department's Rota",
  description:
    "The Shift joins the Rota of the Department that its Role belongs to, which is the Staff Member's usual Role when the request names none. A Shift that overlaps another of the Staff Member's Shifts in another Department is refused with that Shift's details.",
  params: departmentWeekPathSchema,
  body: shiftRequestSchema,
  response: { status: 201, schema: shiftSchema },
  errors: addShiftErrors,
});

export const addShiftInFirstDepartmentContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/rotas/{weekStart}/shifts',
  access: 'venueMember',
  summary: 'Add a Shift to the Venue, as before Departments',
  description:
    "Kept for clients that predate Departments. It does what adding a Shift to a Department's Rota does, without naming the Department.",
  params: weekPathSchema,
  body: shiftRequestSchema,
  response: { status: 201, schema: shiftSchema },
  errors: addShiftErrors,
});
