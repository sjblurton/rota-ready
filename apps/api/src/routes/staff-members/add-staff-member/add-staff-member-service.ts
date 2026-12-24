import { apiErrorCode, planAllows, type NewStaffMember } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { findActiveRolesAmong } from '#src/modules/roles/role-data.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { isEmailTaken } from '#src/modules/staff-members/staff-member-data.js';
import { newStaffLinkColumns, type StaffMemberResult } from '#src/modules/staff-members/staff-member-service.js';
import { countActiveStaffMembers, createStaffMember } from './add-staff-member-data.js';

type CreateAddStaffMemberServiceArguments = { db: Db; staffLinkKey: Buffer };

function rolesAndContact(newStaffMember: NewStaffMember) {
  if ('roleIds' in newStaffMember) {
    const { roleIds, ...contact } = newStaffMember;
    return { roleIds, contact };
  }
  const { roleId, ...contact } = newStaffMember;
  return { roleIds: [roleId], contact };
}

export function createAddStaffMemberService({ db, staffLinkKey }: CreateAddStaffMemberServiceArguments) {
  return async function addStaffMember(
    venue: Pick<Venue, 'id' | 'plan'>,
    newStaffMember: NewStaffMember,
  ): Promise<StaffMemberResult<'not_found' | 'staff_member_email_taken' | 'staff_member_limit_reached'>> {
    const { roleIds, contact } = rolesAndContact(newStaffMember);
    const [usualRoleId] = roleIds;
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, venue.id);
      const roles = await findActiveRolesAmong(tx, venue.id, roleIds);
      if (!usualRoleId || roles.length !== roleIds.length) {
        return refuse(apiErrorCode.not_found);
      }
      if ((await countActiveStaffMembers(tx, venue.id)) >= planAllows[venue.plan].staffMemberLimit) {
        return refuse(apiErrorCode.staff_member_limit_reached);
      }
      if (contact.email && (await isEmailTaken(tx, { venueId: venue.id, email: contact.email }))) {
        return refuse(apiErrorCode.staff_member_email_taken);
      }
      const staffMember = await createStaffMember(tx, {
        ...contact,
        usualRoleId,
        ...newStaffLinkColumns(staffLinkKey).columns,
        venueId: venue.id,
        roles: { createMany: { data: roleIds.map((roleId) => ({ roleId })) } },
      });
      return { ok: true, staffMember };
    });
  };
}

export type AddStaffMemberService = ReturnType<typeof createAddStaffMemberService>;
