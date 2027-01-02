import { apiErrorCode, type StaffMemberRolesRequest } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { findActiveRolesAmong } from '#src/modules/roles/role-data.js';
import type { StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { saveStaffMember, withStaffMemberLocked } from '#src/modules/staff-members/staff-member-service.js';

export function createSetStaffMemberRolesService({ db }: { db: Db }) {
  return function setStaffMemberRoles(
    key: StaffMemberKey,
    { roleIds, usualRoleId, shownRoleIds, version }: StaffMemberRolesRequest,
  ) {
    return withStaffMemberLocked(db, { ...key, seenVersion: version }, async (tx) => {
      const roles = await findActiveRolesAmong(tx, key.venueId, roleIds);
      if (roles.length !== roleIds.length) {
        return refuse(apiErrorCode.not_found);
      }
      return saveStaffMember(tx, key, {
        usualRole: { connect: { id: usualRoleId } },
        roles: {
          deleteMany: { roleId: { notIn: roleIds, ...(shownRoleIds && { in: shownRoleIds }) } },
          createMany: { data: roleIds.map((roleId) => ({ roleId })), skipDuplicates: true },
        },
      });
    });
  };
}

export type SetStaffMemberRolesService = ReturnType<typeof createSetStaffMemberRolesService>;
