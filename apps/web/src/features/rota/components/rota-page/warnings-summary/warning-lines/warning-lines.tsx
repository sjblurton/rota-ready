import { DAILY_REST_HOURS, WEEKLY_REST_HOURS } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import type { useWarningLines } from '@/features/rota/components/rota-page/use-warning-lines/use-warning-lines';
import { WarningList } from '../warning-list/warning-list';

interface WarningLinesProps {
  warnings: ReturnType<typeof useWarningLines>;
  limit?: number;
}

export function WarningLines({ warnings: { rest, other, all }, limit = all.length }: WarningLinesProps) {
  const { t } = useTranslation();
  const shown = new Set(all.slice(0, limit).map(({ key }) => key));
  return (
    <>
      {rest.length > 0 && (
        <p className="pl-6 font-medium">
          {t('rota.restWarning.summary', {
            count: rest.length,
            dailyRestHours: DAILY_REST_HOURS,
            weeklyRestHours: WEEKLY_REST_HOURS,
          })}
        </p>
      )}
      <WarningList label={t('rota.restWarning.listLabel')} lines={rest.filter(({ key }) => shown.has(key))} />
      {rest.length > 0 && other.length > 0 && (
        <p className="pl-6 font-medium">{t('rota.warnings.otherHeading', { count: other.length })}</p>
      )}
      <WarningList label={t('rota.warnings.otherListLabel')} lines={other.filter(({ key }) => shown.has(key))} />
    </>
  );
}
