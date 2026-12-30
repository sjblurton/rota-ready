import { clearDraftedShiftsSchema, clearedDraftedShiftsSchema, departmentWeekPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const clearDraftedShiftsContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/drafted-shifts',
  access: 'venueOwner',
  summary: "Remove the Shifts still Drafted by AI from a Department's Draft Rota",
  description:
    'Removes those of `shiftIds` that are still as Draft with AI added them and have not started. A Shift edited since, one added another way and one of another Week or Department stay, and so do the Rota Rows. Answers with the Shifts it removed. It does not count as a draft.',
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  body: clearDraftedShiftsSchema,
  response: { status: 200, schema: clearedDraftedShiftsSchema },
  errors: { not_found: 404, rota_already_published: 409 },
});
