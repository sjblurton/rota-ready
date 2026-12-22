import type { StaffMember } from '@rota-ready/shared';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { useRoleGroups } from '@/features/staff-members/components/staff-page/use-role-groups/use-role-groups';
import { RoleGroupBadges } from './role-group-badges/role-group-badges';

interface StaffMemberRoleBadgesProps {
  venueId: string;
  staffMember: StaffMember;
}

export function StaffMemberRoleBadges({ venueId, staffMember }: StaffMemberRoleBadgesProps) {
  const { t } = useTranslation();
  const groups = useRoleGroups(venueId, staffMember);

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {groups.map(({ department, roles }, index) => (
        <Fragment key={department?.id ?? 'all'}>
          {index > 0 && ' '}
          <span className="flex flex-wrap items-center gap-1">
            {index > 0 && (
              <span aria-hidden="true" className="pr-1 text-muted-foreground">
                ·
              </span>
            )}
            {department && (
              <span className="text-xs text-muted-foreground">
                {t('staff.roles.department', { department: department.name })}
              </span>
            )}
            <RoleGroupBadges staffMember={staffMember} roles={roles} />
          </span>
        </Fragment>
      ))}
    </span>
  );
}
