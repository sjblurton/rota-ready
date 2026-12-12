import { byStaffMemberName } from '@rota-ready/shared';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import { toStaffMember } from '#src/features/staff-members/staff-member-response.js';
import type { ListStaffMembersService } from './list-staff-members-service.js';

export function listStaffMembersController(listStaffMembers: ListStaffMembersService): VenueRequestHandler<object> {
  return async (_req, res) => {
    const list = await listStaffMembers(res.locals.venue.id);
    res.json(list.map(toStaffMember).sort(byStaffMemberName));
  };
}
