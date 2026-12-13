import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toStaffMember } from '#src/features/staff-members/staff-member-response.js';
import { setStaffMemberRolesContract } from './set-staff-member-roles-contract.js';
import type { SetStaffMemberRolesService } from './set-staff-member-roles-service.js';

export function setStaffMemberRolesController(setStaffMemberRoles: SetStaffMemberRolesService) {
  return handlerFor(setStaffMemberRolesContract, async ({ venue, params, body }) => {
    const result = await setStaffMemberRoles({ id: params.staffMemberId, venueId: venue.id }, body);
    return result.ok ? reply(toStaffMember(result.staffMember)) : result;
  });
}
