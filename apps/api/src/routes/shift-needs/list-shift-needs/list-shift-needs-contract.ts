import { departmentPathSchema, shiftNeedListSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listShiftNeedsContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments/{departmentId}/shift-needs',
  access: 'venueMember',
  summary: "List a Department's Shift Needs",
  description: 'Needs the Shift Needs plan feature. An archived Department can still be read.',
  params: departmentPathSchema,
  records: ['shiftNeedsDepartmentInPathEvenIfArchived'],
  response: { status: 200, schema: shiftNeedListSchema },
  errors: { not_found: 404, not_in_plan: 403 },
});
