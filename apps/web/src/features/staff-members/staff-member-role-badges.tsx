import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';

export function StaffMemberRoleBadges({ staffMember }: { staffMember: StaffMember }) {
  const { t } = useTranslation();
  const { usualRole } = staffMember;
  const others = staffMember.roles.filter((role) => role.id !== usualRole.id);

  return (
    <span className="flex flex-wrap gap-1">
      <Badge>
        {usualRole.name}
        <span className="sr-only"> {t('staff.roles.usualSuffix')}</span>
      </Badge>
      {others.map((role) => (
        <Badge key={role.id} variant="secondary">
          {role.name}
        </Badge>
      ))}
    </span>
  );
}
