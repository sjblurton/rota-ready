import { departmentWeekRowPathSchema, seenShiftsRequestSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

const removedRowErrorStatuses = {
  not_found: 404,
  rota_week_ended: 409,
  rota_row_shift_started: 409,
  shift_out_of_date: 409,
} as const;

export const removeRowContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/rows/{staffMemberId}',
  access: 'departmentEditor',
  summary: "Remove a Staff Member's row from a Department's Rota",
  description:
    "Deletes the Staff Member's Shifts of the Week with the row. A Week that has ended, or a Shift that has started, refuses it. The body carries the Shifts the person saw: when one it would delete has been added or changed since, nothing is removed and the refusal is shift_out_of_date. With no body nothing is checked.",
  params: departmentWeekRowPathSchema,
  records: ['activeDepartmentInPath', 'activeStaffMemberInPath'],
  body: seenShiftsRequestSchema.optional(),
  response: { status: 204 },
  errors: removedRowErrorStatuses,
});
