import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toStaffMember } from '#src/features/staff-members/staff-member-response.js';
import { addStaffMemberContract } from './add-staff-member-contract.js';
import type { AddStaffMemberService } from './add-staff-member-service.js';

export function addStaffMemberController(addStaffMember: AddStaffMemberService) {
  return handlerFor(addStaffMemberContract, async ({ venue, body }) => {
    const result = await addStaffMember(venue, body);
    return result.ok ? reply(toStaffMember(result.staffMember)) : result;
  });
}
