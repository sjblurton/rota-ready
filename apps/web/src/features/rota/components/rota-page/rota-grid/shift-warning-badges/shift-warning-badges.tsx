import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { RestBadge } from '@/features/rota/components/rota-page/rota-grid/rest-badge/rest-badge';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { WarningBadge } from '@/features/rota/components/rota-page/warning-badge/warning-badge';

type ShiftWarningBadgesProps = { rotaRef: RotaRef; shift: Shift };

export function ShiftWarningBadges({ rotaRef, shift }: ShiftWarningBadgesProps) {
  const { t } = useTranslation();
  const { hasRest, isUnavailable, isOverMaximumHours } = useShiftWarnings(rotaRef, shift);
  if (!hasRest && !isUnavailable && !isOverMaximumHours) {
    return null;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {hasRest && <RestBadge />}
      {isUnavailable && <WarningBadge label={t('rota.unavailableWarning.badge')} />}
      {isOverMaximumHours && <WarningBadge label={t('rota.maximumHoursWarning.badge')} />}
    </div>
  );
}
