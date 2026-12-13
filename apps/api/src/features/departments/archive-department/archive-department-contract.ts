import { departmentPathSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const archiveDepartmentContract = contract({
  method: 'post',
  path: '/api/venues/{venueId}/departments/{departmentId}/archive',
  access: 'venueMember',
  summary: 'Archive a Department with no active Roles and no Shifts still to end',
  description: "The Venue's last active Department can't be archived.",
  params: departmentPathSchema,
  response: { status: 204 },
  errors: {
    not_found: 404,
    department_is_last: 409,
    department_has_roles: 409,
    department_has_upcoming_shifts: 409,
  },
});
