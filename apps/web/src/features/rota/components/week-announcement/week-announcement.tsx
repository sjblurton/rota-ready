import { formatLocalDate, isWeekStart } from '@rota-ready/shared';
import { useMatch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function WeekAnnouncement() {
  const { t } = useTranslation();
  const rota = useMatch({ from: '/_authenticated/venues/$venueId/rota/$weekStart', shouldThrow: false });
  const weekStart = rota?.params.weekStart ?? '';
  return (
    <div role="status" className="sr-only">
      {isWeekStart(weekStart) && t('rota.weekOf', { date: formatLocalDate(weekStart, { withYear: true }) })}
    </div>
  );
}
