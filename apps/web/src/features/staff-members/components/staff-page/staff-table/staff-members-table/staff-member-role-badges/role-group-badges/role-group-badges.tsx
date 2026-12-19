import type { StaffMember, StaffMemberRole } from '@rota-ready/shared';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';

type RoleGroupBadgesProps = { staffMember: StaffMember; roles: StaffMemberRole[] };

export function RoleGroupBadges({ staffMember, roles }: RoleGroupBadgesProps) {
  const { t } = useTranslation();

  return roles.map((role, index) => (
    <Fragment key={role.id}>
      {index > 0 && ' '}
      {role.id === staffMember.usualRole.id ? (
        <Badge>
          {role.name}
          <span className="sr-only"> {t('staff.roles.usualSuffix')}</span>
        </Badge>
      ) : (
        <Badge variant="secondary">{role.name}</Badge>
      )}
    </Fragment>
  ));
}
