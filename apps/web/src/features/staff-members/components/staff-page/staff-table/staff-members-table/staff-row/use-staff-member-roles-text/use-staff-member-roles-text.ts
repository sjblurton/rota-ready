import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useRoleGroups } from '@/features/staff-members/components/staff-page/use-role-groups/use-role-groups';

export function useStaffMemberRolesText(venueId: string, staffMember: StaffMember): string {
  const { t } = useTranslation();
  return useRoleGroups(venueId, staffMember)
    .map(({ department, roles }) => {
      const names = roles.map((role) => role.name).join(', ');
      return department ? `${t('staff.roles.department', { department: department.name })} ${names}` : names;
    })
    .join(', ');
}
