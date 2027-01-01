import { departmentWeekPathSchema, restBeforeSavingRequestSchema, restBeforeSavingSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const previewRestWarningsContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/rest-warnings',
  access: 'departmentEditor',
  summary: 'List the short rest a Shift would have if it were saved',
  description:
    'Takes the Shift as it would be saved, with shiftId when it changes one, and saves nothing. It looks at every Department and the Weeks either side, and answers with each short rest before or after this Shift. The Rota puts its own warning on the later of the two Shifts. Times that overlap another Shift give none.',
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  body: restBeforeSavingRequestSchema,
  response: { status: 200, schema: restBeforeSavingSchema },
  errors: { not_found: 404, invalid_request: 400, shift_no_close: 409 },
});
