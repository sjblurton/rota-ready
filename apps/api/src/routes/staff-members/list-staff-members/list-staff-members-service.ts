import type { ManagerStaffMember } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { toStaffMember } from '#src/modules/staff-members/staff-member-response.js';
import { findActiveStaffMembers, findRoleIdsOfEditor, findStaffMembersOfEditor } from './list-staff-members-data.js';

type FindForManagerArguments = { venueId: string; userId: string };

async function findForManager(db: Db, editor: FindForManagerArguments): Promise<ManagerStaffMember[]> {
  const [staffMembers, roleIds] = await Promise.all([
    findStaffMembersOfEditor(db, editor),
    findRoleIdsOfEditor(db, editor),
  ]);
  return staffMembers.map(toStaffMember).map(({ id, name, usualRole, roles, targetHours, maximumHours, version }) => ({
    id,
    name,
    usualRole,
    roles: roles.filter((role) => role.id === usualRole.id || roleIds.has(role.id)),
    targetHours,
    maximumHours,
    version,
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
