import { staffMemberPathSchema, staffMemberRolesRequestSchema, staffMemberSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const setStaffMemberRolesContract = contract({
  method: 'put',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/roles',
  access: 'venueOwner',
  summary: "Replace an active Staff Member's Roles and usual Role",
  description:
    "Every Role must be one of the Venue's active Roles, and usualRoleId must be one of roleIds. Send the Roles the Owner could tick as shownRoleIds: a Role left out of both lists is kept. Without shownRoleIds, every Role left out of roleIds is removed. The body carries the version the person saw: when anything of the Staff Member has been saved since, the save is refused with staff_member_out_of_date and nothing is saved. A body with no version saves as before.",
  params: staffMemberPathSchema,
  records: ['activeStaffMemberInPath'],
  body: staffMemberRolesRequestSchema,
  response: { status: 200, schema: staffMemberSchema },
  errors: { not_found: 404, staff_member_out_of_date: 409 },
});
