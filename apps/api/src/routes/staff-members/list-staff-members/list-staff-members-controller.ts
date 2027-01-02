import { byStaffMemberName, memberRole } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listStaffMembersContract } from './list-staff-members-contract.js';
import type { ListStaffMembersService } from './list-staff-members-service.js';

export function listStaffMembersController(listStaffMembers: ListStaffMembersService) {
  return handlerFor(listStaffMembersContract, async ({ venue, role, userId }) => {
    const managerUserId = role === memberRole.manager ? userId : null;
    const list = await listStaffMembers({ venueId: venue.id, managerUserId });
    return reply(list.toSorted(byStaffMemberName));
  });
}
