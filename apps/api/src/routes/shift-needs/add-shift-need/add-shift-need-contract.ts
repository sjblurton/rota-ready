import { departmentPathSchema, shiftNeedRequestSchema, shiftNeedSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const addShiftNeedContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/shift-needs',
  access: 'venueMember',
  summary: 'Add a Shift Need to an active Department',
  description:
    "Needs the Shift Needs plan feature. The Role must be one of the Department's active Roles: another Department's Role is an invalid_request.",
  params: departmentPathSchema,
  records: ['activeShiftNeedsDepartmentInPath'],
  body: shiftNeedRequestSchema,
  response: { status: 201, schema: shiftNeedSchema },
  errors: { not_found: 404, not_in_plan: 403, invalid_request: 400 },
});
