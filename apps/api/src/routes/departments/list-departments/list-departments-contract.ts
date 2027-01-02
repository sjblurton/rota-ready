import { departmentListSchema, venuePathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listDepartmentsContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/departments',
  access: 'venueViewer',
  summary: "List the Venue's active Departments, the first Department first",
  description:
    'Archived Departments are left out. A Manager is listed only the Departments they have Can view or Can edit on, and told with `canEdit` which of them they have Can edit on.',
  params: venuePathSchema,
  response: { status: 200, schema: departmentListSchema },
  errors: {},
});
