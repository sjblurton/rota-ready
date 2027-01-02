import { byRoleName, type StaffMember, type StaffMemberRoles } from '@rota-ready/shared';
import { staffMemberPartName } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import type { StaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';
import { keepRoleTicks } from './keep-role-ticks/keep-role-ticks';

function idsOf(roleIds: string[]) {
  return roleIds.toSorted((a, b) => a.localeCompare(b)).join(',');
}

function namesOf({ roles }: StaffMember) {
  return roles
    .toSorted(byRoleName)
    .map((role) => role.name)
    .join(', ');
}

export function rolesPart(activeRoleIds: () => string[]): StaffMemberPart<StaffMemberRoles, StaffMemberRoles> {
  return {
    name: staffMemberPartName.roles,
    values: ({ roles, usualRole }) => ({ roleIds: roles.map((role) => role.id), usualRoleId: usualRole.id }),
    keep: (edit) => keepRoleTicks(edit, activeRoleIds()),
    fields: [
      {
        label: 'staff.changed.roles.roles',
        of: ({ roles }) => idsOf(roles.map((role) => role.id)),
        sent: ({ roleIds }) => idsOf(roleIds),
        text: namesOf,
      },
      {
        label: 'staff.changed.roles.usualRole',
        of: ({ usualRole }) => usualRole.id,
        sent: ({ usualRoleId }) => usualRoleId,
        text: ({ usualRole }) => usualRole.name,
      },
    ],
  };
}
