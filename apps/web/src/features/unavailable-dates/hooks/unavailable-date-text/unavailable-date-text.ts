import { formatLocalDateRange, type UnavailableDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useVenueToday } from '@/features/venues/queries/venue-queries/venue-queries';

export function useUnavailableDateText(venueId: string) {
  const { t } = useTranslation();
  const today = useVenueToday(venueId);

  function datesOf(unavailableDate: UnavailableDate): string {
    const { first, last } = formatLocalDateRange(unavailableDate, { today });
    return unavailableDate.firstDate === unavailableDate.lastDate
      ? first
      : t('unavailableDates.range', { first, last });
  }

  function withNoteOf(unavailableDate: UnavailableDate): string {
    const dates = datesOf(unavailableDate);
    return unavailableDate.note ? t('unavailableDates.withNote', { dates, note: unavailableDate.note }) : dates;
  }

  return { datesOf, withNoteOf };
}
