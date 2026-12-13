import { departmentSchema, newDepartmentSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const addDepartmentContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments',
  access: 'venueMember',
  summary: 'Add a Department to the Venue',
  description:
    "The new Department copies the opening hours and close-down time of copyHoursFrom, or of the first Department without it. With currentDepartmentName, the Venue's only Department is renamed to it as the new one is added; with more than one Department that is an invalid_request.",
  params: venuePathSchema,
  body: newDepartmentSchema,
  response: { status: 201, schema: departmentSchema },
  errors: { not_found: 404, invalid_request: 400, department_name_taken: 409, department_limit_reached: 409 },
});
