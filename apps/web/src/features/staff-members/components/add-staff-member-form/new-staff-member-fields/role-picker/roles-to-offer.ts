import type { Role, StaffMemberRole } from '@rota-ready/shared';

interface RolesToOfferInput {
  venueRoles: Role[];
  onlyDepartment: string | undefined;
  currentRole: StaffMemberRole | undefined;
}

export function activeRolesToOffer({
  venueRoles,
  onlyDepartment,
}: Pick<RolesToOfferInput, 'venueRoles' | 'onlyDepartment'>) {
  if (!onlyDepartment) {
    return venueRoles;
  }
  return venueRoles.filter(({ departmentId }) => departmentId === onlyDepartment);
}

export function rolesToOffer({ venueRoles, onlyDepartment, currentRole }: RolesToOfferInput): StaffMemberRole[] {
  const activeRoles = activeRolesToOffer({ venueRoles, onlyDepartment });
  if (currentRole && activeRoles.every((role) => role.id !== currentRole.id)) {
    return [...activeRoles, currentRole];
  }
  return activeRoles;
}
