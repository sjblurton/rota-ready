import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toStaffMember } from '#src/features/staff-members/staff-member-response.js';
import { editStaffMemberContract } from './edit-staff-member-contract.js';
import type { EditStaffMemberService } from './edit-staff-member-service.js';

export function editStaffMemberController(editStaffMember: EditStaffMemberService) {
  return handlerFor(editStaffMemberContract, async ({ venue, params, body }) => {
    const result = await editStaffMember({ id: params.staffMemberId, venueId: venue.id }, body);
    return result.ok ? reply(toStaffMember(result.staffMember)) : result;
  });
}
