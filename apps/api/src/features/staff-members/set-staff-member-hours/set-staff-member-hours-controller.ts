import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toStaffMember } from '#src/features/staff-members/staff-member-response.js';
import { setStaffMemberHoursContract } from './set-staff-member-hours-contract.js';
import type { SetStaffMemberHoursService } from './set-staff-member-hours-service.js';

export function setStaffMemberHoursController(setStaffMemberHours: SetStaffMemberHoursService) {
  return handlerFor(setStaffMemberHoursContract, async ({ venue, params, body }) => {
    const result = await setStaffMemberHours({ id: params.staffMemberId, venueId: venue.id }, body);
    return result.ok ? reply(toStaffMember(result.staffMember)) : result;
  });
}
