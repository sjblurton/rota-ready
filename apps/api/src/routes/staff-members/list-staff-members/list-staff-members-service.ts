import type { StaffMember } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { toStaffMember } from '#src/modules/staff-members/staff-member-response.js';
import { findActiveStaffMembers, findRoleIdsOfEditor, findStaffMembersOfEditor } from './list-staff-members-data.js';

type FindStaffMembersForManagerArguments = { venueId: string; userId: string };

async function findForManager(db: Db, editor: FindStaffMembersForManagerArguments): Promise<StaffMember[]> {
  const [staffMembers, roleIds] = await Promise.all([
    findStaffMembersOfEditor(db, editor),
    findRoleIdsOfEditor(db, editor),
  ]);
  return staffMembers.map(toStaffMember).map((staffMember) => ({
    ...staffMember,
    roles: staffMember.roles.filter(({ id }) => id === staffMember.usualRole.id || roleIds.has(id)),
    email: null,
    phone: null,
    note: null,
  }));
}

type ListStaffMembersArguments = { venueId: string; managerUserId: string | null };

export function createListStaffMembersService({ db }: { db: Db }) {
  return async function listStaffMembers({ venueId, managerUserId }: ListStaffMembersArguments) {
    if (managerUserId) {
      return findForManager(db, { venueId, userId: managerUserId });
    }
    const staffMembers = await findActiveStaffMembers(db, venueId);
    return staffMembers.map(toStaffMember);
  };
}

export type ListStaffMembersService = ReturnType<typeof createListStaffMembersService>;
