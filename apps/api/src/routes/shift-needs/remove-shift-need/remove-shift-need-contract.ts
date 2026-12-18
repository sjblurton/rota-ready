import { shiftNeedPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const removeShiftNeedContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/departments/{departmentId}/shift-needs/{shiftNeedId}',
  access: 'venueMember',
  summary: 'Remove a Shift Need from an active Department',
  description: 'Needs the Shift Needs plan feature.',
  params: shiftNeedPathSchema,
  records: ['activeShiftNeedsDepartmentInPath', 'shiftNeedInPath'],
  response: { status: 204 },
  errors: { not_found: 404, not_in_plan: 403 },
});
