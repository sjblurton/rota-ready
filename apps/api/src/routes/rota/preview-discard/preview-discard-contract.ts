import { departmentWeekPathSchema, discardPreviewSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const previewDiscardContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/discard-changes',
  access: 'departmentEditor',
  summary: 'List the unsent changes to a published Rota',
  description:
    'Lists every Shift added, changed or deleted since Staff Members were last told, what discarding would put back, why any of them would stay as it is, and who it would put back on the Rota.',
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  response: { status: 200, schema: discardPreviewSchema },
  errors: { not_found: 404, rota_not_published: 409 },
});
