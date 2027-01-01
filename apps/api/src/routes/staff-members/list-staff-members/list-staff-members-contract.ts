import { staffMemberListSchema, venuePathSchema, managerStaffMemberListSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const listStaffMembersContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/staff-members',
  access: 'venueEditor',
  summary: "List the Venue's active Staff Members, sorted by name",
  description:
    "Archived Staff Members are left out. Each one lists their Roles, sorted by name. A Manager with Can edit gets only those who work a Role of a Department they can edit or have been on its Rotas, with no email, phone number or note, and no other Department's Roles but the usual one.",
  params: venuePathSchema,
  response: { status: 200, schema: staffMemberListSchema, managerSchema: managerStaffMemberListSchema },
  errors: {},
});
