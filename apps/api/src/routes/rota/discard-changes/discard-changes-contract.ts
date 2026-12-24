import { departmentWeekPathSchema, discardChangesRequestSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const discardChangesContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/discard-changes',
  access: 'venueOwner',
  summary: 'Put a published Rota back to what Staff Members were last told',
  description:
    'Puts changed and deleted Shifts back, and deletes Shifts added since. Nobody is notified. A Shift that has started, or that would go to an archived person or clash, stays as it is. Send the `seen` of the list the changes were read from: it refuses when the list is no longer the same.',
  params: departmentWeekPathSchema,
  body: discardChangesRequestSchema,
  records: ['activeDepartmentInPath'],
  response: { status: 204 },
  errors: { not_found: 404, rota_not_published: 409, rota_changed_since_seen: 409 },
});
