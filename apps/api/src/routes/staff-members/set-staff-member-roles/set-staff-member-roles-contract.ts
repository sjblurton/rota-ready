import { staffMemberPathSchema, staffMemberRolesSchema, staffMemberSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const setStaffMemberRolesContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/roles',
  access: 'venueMember',
  summary: "Replace an active Staff Member's Roles and usual Role",
  description: "Every Role must be one of the Venue's active Roles, and usualRoleId must be one of roleIds.",
  params: staffMemberPathSchema,
  records: ['activeStaffMemberInPath'],
  body: staffMemberRolesSchema,
  response: { status: 200, schema: staffMemberSchema },
  errors: { not_found: 404 },
});
