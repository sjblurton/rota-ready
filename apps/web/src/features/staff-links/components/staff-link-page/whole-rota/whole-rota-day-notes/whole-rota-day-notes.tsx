import { formatDayOfMonth, formatShortWeekday } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';

export function WholeRotaDayNotes({ days }: { days: RotaDay[] }) {
  const { t } = useTranslation();
  const notes = days
    .filter(({ isClosed, bankHolidayTitle }) => isClosed || bankHolidayTitle)
    .map(({ date, isClosed, bankHolidayTitle: title }) => {
      const day = `${formatShortWeekday(date)} ${formatDayOfMonth(date)}`;
      if (!title) {
        return t('staffLink.wholeRota.closedDay', { day });
      }
      return isClosed
        ? t('staffLink.wholeRota.closedBankHoliday', { day, title })
        : t('staffLink.wholeRota.bankHoliday', { day, title });
    });

  if (notes.length === 0) {
    return null;
  }

  return <p className="text-center text-sm text-muted-foreground">{notes.join(' · ')}</p>;
}
