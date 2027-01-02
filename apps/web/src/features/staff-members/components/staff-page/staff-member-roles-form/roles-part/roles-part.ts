import { byRoleName, type StaffMember, type StaffMemberRoles } from '@rota-ready/shared';
import type { StaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';
import { usualRoleAfterTicking } from '../usual-role-after-ticking/usual-role-after-ticking';

function idsOf(roleIds: string[]) {
  return roleIds.toSorted((a, b) => a.localeCompare(b)).join(',');
}

function namesOf({ roles }: StaffMember) {
  return roles
    .toSorted(byRoleName)
    .map((role) => role.name)
    .join(', ');
}

export const rolesPart: StaffMemberPart<StaffMemberRoles, StaffMemberRoles> = {
  name: 'roles',
  values: ({ roles, usualRole }) => ({ roleIds: roles.map((role) => role.id), usualRoleId: usualRole.id }),
  settle: (values) => ({ ...values, usualRoleId: usualRoleAfterTicking(values.roleIds, values.usualRoleId) }),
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
