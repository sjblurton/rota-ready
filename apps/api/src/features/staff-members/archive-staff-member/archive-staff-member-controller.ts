import { handlerFor } from '#src/contracts/endpoint.js';
import { archiveStaffMemberContract } from './archive-staff-member-contract.js';
import type { ArchiveStaffMemberService } from './archive-staff-member-service.js';

export function archiveStaffMemberController(archiveStaffMember: ArchiveStaffMemberService) {
  return handlerFor(archiveStaffMemberContract, ({ venue, params }) =>
    archiveStaffMember({ id: params.staffMemberId, venueId: venue.id }),
  );
}
