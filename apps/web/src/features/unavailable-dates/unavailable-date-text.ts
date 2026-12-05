import { formatLocalDate, type UnavailableDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

export function useUnavailableDateText() {
  const { t } = useTranslation();

  function datesOf({ firstDate, lastDate }: UnavailableDate): string {
    const first = formatLocalDate(firstDate);
    return firstDate === lastDate ? first : t('unavailableDates.range', { first, last: formatLocalDate(lastDate) });
  }

  function withNoteOf(unavailableDate: UnavailableDate): string {
    const dates = datesOf(unavailableDate);
    return unavailableDate.note ? t('unavailableDates.withNote', { dates, note: unavailableDate.note }) : dates;
  }

  return { datesOf, withNoteOf };
}
