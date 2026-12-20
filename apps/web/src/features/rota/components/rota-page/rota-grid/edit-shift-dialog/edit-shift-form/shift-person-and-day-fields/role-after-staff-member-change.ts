import type { Role, StaffMember } from '@rota-ready/shared';
import { shiftRoleChoices } from '@/features/rota/components/rota-page/rota-grid/shift-roles/shift-roles';

type RoleAfterStaffMemberChangeArguments = {
  chosen: Pick<StaffMember, 'usualRole' | 'roles'> | undefined;
  venueRoles: Pick<Role, 'id' | 'departmentId'>[];
  departmentId: string;
  currentRoleId: string | null | undefined;
};

export function roleAfterStaffMemberChange({
  chosen,
  venueRoles,
  departmentId,
  currentRoleId,
}: RoleAfterStaffMemberChangeArguments): string | null {
  const choices = chosen ? shiftRoleChoices(chosen, venueRoles, departmentId) : [];
  const theyWorkTheCurrentRole = choices.some(({ id }) => id === currentRoleId);
  return theyWorkTheCurrentRole ? null : (choices[0]?.id ?? '');
}
