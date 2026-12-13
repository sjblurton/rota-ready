import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toStaffMember } from '#src/features/staff-members/staff-member-response.js';
import { setStaffMemberNoteContract } from './set-staff-member-note-contract.js';
import type { SetStaffMemberNoteService } from './set-staff-member-note-service.js';

export function setStaffMemberNoteController(setStaffMemberNote: SetStaffMemberNoteService) {
  return handlerFor(setStaffMemberNoteContract, async ({ venue, params, body }) => {
    const result = await setStaffMemberNote({ id: params.staffMemberId, venueId: venue.id }, body);
    return result.ok ? reply(toStaffMember(result.staffMember)) : result;
  });
}
