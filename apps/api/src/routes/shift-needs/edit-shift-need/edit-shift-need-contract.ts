import { shiftNeedPathSchema, shiftNeedRequestSchema, shiftNeedSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const editShiftNeedContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/departments/{departmentId}/shift-needs/{shiftNeedId}',
  access: 'venueMember',
  summary: "Replace a Shift Need's weekday, Role, times and headcount",
  description:
    "Needs the Shift Needs plan feature. The Role must be one of the Department's active Roles: another Department's Role is an invalid_request.",
  params: shiftNeedPathSchema,
  records: ['activeShiftNeedsDepartmentInPath', 'shiftNeedInPath'],
  body: shiftNeedRequestSchema,
  response: { status: 200, schema: shiftNeedSchema },
  errors: { not_found: 404, not_in_plan: 403, invalid_request: 400 },
});
