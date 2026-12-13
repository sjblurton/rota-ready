import { departmentListSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listDepartmentsContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments',
  access: 'venueMember',
  summary: "List the Venue's active Departments, the first Department first",
  description: 'Archived Departments are left out.',
  params: venuePathSchema,
  response: { status: 200, schema: departmentListSchema },
  errors: {},
});
