import { roleNameKey, ROLE_NAME_MAX_LENGTH, type StaffMemberRole } from '@rota-ready/shared';

interface CanAddRoleInput {
  typed: string;
  roles: StaffMemberRole[];
  venueRoles: StaffMemberRole[];
}

export function canAddRole({ typed, roles, venueRoles }: CanAddRoleInput): boolean {
  const typedKey = roleNameKey(typed);
  return (
    typed.length > 0 &&
    typed.length <= ROLE_NAME_MAX_LENGTH &&
    [...roles, ...venueRoles].every((role) => roleNameKey(role.name) !== typedKey)
  );
}
