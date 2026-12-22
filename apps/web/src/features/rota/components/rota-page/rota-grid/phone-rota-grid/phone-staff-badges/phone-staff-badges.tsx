import type { RestWarning } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { WeeklyRestBadge } from '../../weekly-rest-badge/weekly-rest-badge';
import { weeklyRestWarningsOf } from '../../weekly-rest-warnings-of/weekly-rest-warnings-of';

interface PhoneStaffBadgesProps {
  staffMemberId: string;
  restWarnings: RestWarning[];
  isRemoved: boolean;
}

export function PhoneStaffBadges({ staffMemberId, restWarnings, isRemoved }: PhoneStaffBadgesProps) {
  const { t } = useTranslation();
  return (
    <>
      {weeklyRestWarningsOf(restWarnings, staffMemberId).map((warning) => (
        <WeeklyRestBadge key={warning.rule} longestRestMinutes={warning.longestRestMinutes} />
      ))}
      {isRemoved && <Badge variant="secondary">{t('rota.removeRow.removedFromRota')}</Badge>}
    </>
  );
}
