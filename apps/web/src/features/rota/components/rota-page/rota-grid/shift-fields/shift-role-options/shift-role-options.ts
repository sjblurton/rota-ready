import type { Role, StaffMember, StaffMemberRole } from '@rota-ready/shared';
import { shiftRoleChoices } from '@/features/rota/components/rota-page/rota-grid/shift-roles/shift-roles';

interface ShiftRoleOptionsInput<VenueRole> {
  chosenStaffMember: Pick<StaffMember, 'usualRole' | 'roles'> | undefined;
  venueRoles: VenueRole[];
  departmentId: string;
  currentRole: StaffMemberRole | undefined;
  isTheShiftsOwnPerson: boolean;
}

export function shiftRoleOptions<VenueRole extends Pick<Role, 'id' | 'departmentId'>>({
  chosenStaffMember,
  venueRoles,
  departmentId,
  currentRole,
  isTheShiftsOwnPerson,
}: ShiftRoleOptionsInput<VenueRole>) {
  const theirRoles = chosenStaffMember ? shiftRoleChoices(chosenStaffMember, venueRoles, departmentId) : [];
  const roles =
    currentRole && isTheShiftsOwnPerson && !theirRoles.some(({ id }) => id === currentRole.id)
      ? [...theirRoles, currentRole]
      : theirRoles;
  const isOneOfTheirRoles = (roleId: string | null | undefined) => roles.some(({ id }) => id === roleId);
  const rolesToGive = chosenStaffMember
    ? venueRoles.filter((venueRole) => venueRole.departmentId === departmentId && !isOneOfTheirRoles(venueRole.id))
    : [];
  return {
    roles,
    rolesToGive,
    isOneOfTheirRoles,
    hasNoRoleHere: chosenStaffMember !== undefined && roles.length === 0,
  };
}
