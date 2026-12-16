import { departmentPathSchema, departmentSchema, updateDepartmentSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const updateDepartmentContract = contract({
  method: 'patch',
  path: '/api/venues/{venueId}/departments/{departmentId}',
  access: 'venueMember',
  summary: 'Rename an active Department or change its close-down time',
  description:
    "The body needs a name, a closeDownMinutes or both. A new close-down time moves the end of its Until Close Shifts that haven't started, unless the new end would overlap another of the Staff Member's Shifts.",
  params: departmentPathSchema,
  records: ['activeDepartmentInPath'],
  body: updateDepartmentSchema,
  response: { status: 200, schema: departmentSchema },
  errors: { not_found: 404, department_name_taken: 409 },
});
