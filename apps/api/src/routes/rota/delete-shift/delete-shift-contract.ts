import { departmentWeekShiftPathSchema, shiftSaveCheckSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const deleteShiftContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shifts/{shiftId}',
  access: 'venueOwner',
  summary: "Delete a Shift from a Department's Rota",
  description:
    'A Shift that staff were already told about is kept as removed until the next update is sent; any other Shift is deleted for good. The optional body carries the version of the Shift the person saw: when the Shift has changed since, the delete is refused with shift_out_of_date, unless the body says saveOverChanges.',
  params: departmentWeekShiftPathSchema,
  records: ['activeDepartmentInPath', 'shiftInPath'],
  body: shiftSaveCheckSchema.optional(),
  response: { status: 204 },
  errors: { not_found: 404, shift_out_of_date: 409 },
});
