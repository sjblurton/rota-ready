import { clearDraftedShiftsSchema, clearedDraftedShiftsSchema, departmentWeekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const clearDraftedShiftsContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/drafted-shifts',
  access: 'departmentEditor',
  summary: "Remove the Shifts still Drafted by AI from a Department's Draft Rota",
  description:
    'Removes those of `shiftIds` that are still as Draft with AI added them and have not started. A Shift edited since, one added another way and one of another Week or Department stay, and so do the Rota Rows. Answers with the Shifts it removed. It does not count as a draft. `seenShifts` are the Shifts the person saw: when a Shift still Drafted by AI has been added since, or one it was asked to remove has been changed since, nothing is removed and the refusal is shift_out_of_date. Without `seenShifts` nothing is checked.',
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  body: clearDraftedShiftsSchema,
  response: { status: 200, schema: clearedDraftedShiftsSchema },
  errors: { not_found: 404, rota_already_published: 409, shift_out_of_date: 409 },
});
