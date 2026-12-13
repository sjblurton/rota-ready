import { WEEKLY_REST_HOURS } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useDurationText } from '@/features/rota/components/rota-page/duration-text/duration-text';
import { RestBadge } from '@/features/rota/components/rota-page/rota-grid/rest-badge/rest-badge';

export function WeeklyRestBadge({ longestRestMinutes }: { longestRestMinutes: number }) {
  const { t } = useTranslation();
  const restDuration = useDurationText();
  const id = useId();
  return (
    <>
      <RestBadge describedBy={id} />
      <span id={id} hidden>
        {t('rota.restWarning.weekly', { weeklyRestHours: WEEKLY_REST_HOURS, rest: restDuration(longestRestMinutes) })}
      </span>
    </>
  );
}
