import type { StaffMember } from '@rota-ready/shared';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { usePhoneRowRoles } from './use-phone-row-roles';

interface PhoneRowRolesProps {
  venueId: string;
  departmentId: string;
  staffMember: StaffMember;
}

export function PhoneRowRoles({ venueId, departmentId, staffMember }: PhoneRowRolesProps) {
  const { t } = useTranslation();
  const { groups, markedRoleId } = usePhoneRowRoles({ venueId, departmentId, staffMember });

  return (
    <span className="block">
      {groups.map(({ department, roles }, groupIndex) => (
        <Fragment key={department?.id ?? 'all'}>
          {groupIndex > 0 && ', '}
          {department && `${t('staff.roles.department', { department: department.name })} `}
          {roles.map((role, roleIndex) => (
            <Fragment key={role.id}>
              {roleIndex > 0 && ', '}
              {role.id === markedRoleId ? (
                <span className="font-semibold">
                  {role.name}
                  <span className="sr-only"> {t('staff.roles.usualSuffix')}</span>
                </span>
              ) : (
                role.name
              )}
            </Fragment>
          ))}
        </Fragment>
      ))}
    </span>
  );
}
