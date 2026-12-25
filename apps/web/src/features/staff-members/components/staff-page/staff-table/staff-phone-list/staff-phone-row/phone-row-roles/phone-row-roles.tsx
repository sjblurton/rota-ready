import type { StaffMember } from '@rota-ready/shared';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { usePhoneRowRoles } from './use-phone-row-roles';
import { UsualRoleName } from './usual-role-name/usual-role-name';

interface PhoneRowRolesProps {
  venueId: string;
  departmentId: string;
  staffMember: StaffMember;
}

export function PhoneRowRoles({ venueId, departmentId, staffMember }: PhoneRowRolesProps) {
  const { t } = useTranslation();
  const { entries, markedRoleId } = usePhoneRowRoles({ venueId, departmentId, staffMember });

  return (
    <span className="block">
      {entries.map(({ role, department }, index) => (
        <Fragment key={role.id}>
          {index > 0 && ', '}
          {department && `${t('staff.roles.department', { department })} `}
          {role.id === markedRoleId ? <UsualRoleName name={role.name} /> : role.name}
        </Fragment>
      ))}
    </span>
  );
}
