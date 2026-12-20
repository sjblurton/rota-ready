import { useUnavailableDateText } from '@/features/unavailable-dates/hooks/unavailable-date-text/unavailable-date-text';
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

type UnavailableDayLinesProps = { venueId: string; unavailable: UnavailableDay; onlyWithNotes?: boolean };

export function UnavailableDayLines({ venueId, unavailable, onlyWithNotes = false }: UnavailableDayLinesProps) {
  const { withNoteOf } = useUnavailableDateText(venueId);
  const { summaryOf } = useUnavailableEveryWeekText();
  return (
    <ul>
      {unavailable.dates
        .filter((entry) => !onlyWithNotes || entry.note)
        .map((entry) => (
          <li key={entry.id}>{withNoteOf(entry)}</li>
        ))}
      {!onlyWithNotes && unavailable.everyWeek.map((entry) => <li key={entry.id}>{summaryOf(entry)}</li>)}
    </ul>
  );
}
