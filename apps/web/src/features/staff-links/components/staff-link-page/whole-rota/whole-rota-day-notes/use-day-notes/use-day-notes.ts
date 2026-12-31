import { formatDayOfMonth, formatShortWeekday } from '@rota-ready/shared';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';

function dayNoteOf({ date, isClosed, bankHolidayTitle: title }: RotaDay, t: TFunction) {
  const day = `${formatShortWeekday(date)} ${formatDayOfMonth(date)}`;
  if (!title) {
    return t('staffLink.wholeRota.closedDay', { day });
  }
  return isClosed
    ? t('staffLink.wholeRota.closedBankHoliday', { day, title })
    : t('staffLink.wholeRota.bankHoliday', { day, title });
}

export function useDayNotes(days: RotaDay[]) {
  const { t } = useTranslation();
  return days.filter(({ isClosed, bankHolidayTitle }) => isClosed || bankHolidayTitle).map((day) => dayNoteOf(day, t));
}
