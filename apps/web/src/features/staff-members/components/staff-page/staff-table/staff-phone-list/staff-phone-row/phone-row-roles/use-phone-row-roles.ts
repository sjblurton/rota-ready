import type { StaffMember } from '@rota-ready/shared';
import { useRoleGroups } from '@/features/staff-members/components/staff-page/use-role-groups/use-role-groups';

interface UsePhoneRowRolesArguments {
  venueId: string;
  departmentId: string;
  staffMember: StaffMember;
}

export function usePhoneRowRoles({ venueId, departmentId, staffMember }: UsePhoneRowRolesArguments) {
  const everyGroup = useRoleGroups(venueId, staffMember);
  const picked = everyGroup.find(({ department }) => department?.id === departmentId);
  const markedRoleId = staffMember.roles.length > 1 ? staffMember.usualRole.id : undefined;

  if (!picked) {
    return { groups: everyGroup, markedRoleId };
  }
  return { groups: [{ department: null, roles: picked.roles }], markedRoleId };
}
