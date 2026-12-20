import type { RestWarning, StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { RemoveFromRotaButton } from '../../remove-from-rota-button/remove-from-rota-button';
import { WeeklyRestBadge } from '../../weekly-rest-badge/weekly-rest-badge';
import { weeklyRestWarningsOf } from '../../weekly-rest-warnings-of/weekly-rest-warnings-of';

interface PhoneStaffBadgesProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  restWarnings: RestWarning[];
  isRemoved: boolean;
  canRemove: boolean;
}

export function PhoneStaffBadges({ rotaRef, staffMember, restWarnings, isRemoved, canRemove }: PhoneStaffBadgesProps) {
  const { t } = useTranslation();
  return (
    <>
      {weeklyRestWarningsOf(restWarnings, staffMember.id).map((warning) => (
        <WeeklyRestBadge key={warning.rule} longestRestMinutes={warning.longestRestMinutes} />
      ))}
      {isRemoved && <Badge variant="secondary">{t('rota.removeRow.removedFromRota')}</Badge>}
      {canRemove && <RemoveFromRotaButton rotaRef={rotaRef} staffMember={staffMember} layout="phone" />}
    </>
  );
}
