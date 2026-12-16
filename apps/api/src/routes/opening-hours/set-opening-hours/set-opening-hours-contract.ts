import { departmentPathSchema, openingHoursSchema, usualDayRequestSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const setOpeningHoursContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/departments/{departmentId}/opening-hours',
  access: 'venueMember',
  summary: "Set an active Department's Opening Hours on some weekdays, and optionally their Shift Needs",
  description:
    "Replaces the periods on each weekday given, and the Shift Needs too when shiftNeeds is sent, which needs the Shift Needs plan feature. A Shift Need's Role must be one of the Department's active Roles.",
  params: departmentPathSchema,
  records: ['activeDepartmentInPath'],
  body: usualDayRequestSchema,
  response: { status: 200, schema: openingHoursSchema },
  errors: { not_found: 404, not_in_plan: 403, invalid_request: 400 },
});
