import { departmentWeekPathSchema, discardPreviewSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const previewDiscardContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/discard-changes',
  access: 'venueOwner',
  summary: 'List the unsent changes to a published Rota',
  description:
    'Lists every Shift added, changed or deleted since Staff Members were last told, what discarding would put back, and why any of them would stay as it is.',
  params: departmentWeekPathSchema,
  records: ['activeDepartmentInPath'],
  response: { status: 200, schema: discardPreviewSchema },
  errors: { not_found: 404, rota_not_published: 409 },
});
