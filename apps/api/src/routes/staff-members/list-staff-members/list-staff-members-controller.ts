import { byStaffMemberName } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toStaffMember } from '#src/modules/staff-members/staff-member-response.js';
import { listStaffMembersContract } from './list-staff-members-contract.js';
import type { ListStaffMembersService } from './list-staff-members-service.js';

export function listStaffMembersController(listStaffMembers: ListStaffMembersService) {
  return handlerFor(listStaffMembersContract, async ({ venue }) => {
    const list = await listStaffMembers(venue.id);
    return reply(list.map(toStaffMember).toSorted(byStaffMemberName));
  });
}
