import { departmentWeekPathSchema, shiftRequestSchema, shiftSchema, managerShiftSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

const newShiftErrorStatuses = {
  not_found: 404,
  invalid_request: 400,
  shift_overlaps: 409,
  shift_overlaps_other_department: 409,
  shift_no_close: 409,
} as const;

export const addShiftContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shifts',
  access: 'departmentEditor',
  summary: "Add a Shift to a Department's Rota",
  description:
    "The Shift joins the Rota of the Department that its Role belongs to, which is the Staff Member's usual Role when the request names none. A Shift that overlaps another of the Staff Member's Shifts in another Department is refused with that Shift's details.",
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  body: shiftRequestSchema,
  response: { status: 201, schema: shiftSchema, managerSchema: managerShiftSchema },
  errors: newShiftErrorStatuses,
});
