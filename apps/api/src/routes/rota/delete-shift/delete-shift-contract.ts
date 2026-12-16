import { departmentWeekShiftPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const deleteShiftContract = contract({
  method: 'delete',
  path: '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shifts/{shiftId}',
  access: 'venueMember',
  summary: "Delete a Shift from a Department's Rota",
  description:
    'A Shift that staff were already told about is kept as removed until the next update is sent; any other Shift is deleted for good.',
  params: departmentWeekShiftPathSchema,
  records: ['activeDepartmentInPath', 'shiftInPath'],
  response: { status: 204 },
  errors: { not_found: 404 },
});
