import { useNotEndedUnavailableDatesOf } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { useUnavailableDateText } from '@/features/unavailable-dates/hooks/unavailable-date-text/unavailable-date-text';
import { useUnavailableEveryWeekOf } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';
import { type StaffMemberRef } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';

export function useUnavailableLines({ venueId, staffMemberId }: StaffMemberRef) {
  const everyWeek = useUnavailableEveryWeekOf({ venueId, staffMemberId });
  const unavailableDates = useNotEndedUnavailableDatesOf({ venueId, staffMemberId });
  const { summaryOf } = useUnavailableEveryWeekText();
  const { datesOf, withNoteOf } = useUnavailableDateText(venueId);
  return [
    ...everyWeek.map((entry) => ({
      key: entry.id,
      short: summaryOf(entry),
      full: summaryOf(entry),
      isEveryWeek: true,
    })),
    ...unavailableDates.map((entry) => ({
      key: entry.id,
      short: datesOf(entry),
      full: withNoteOf(entry),
      isEveryWeek: false,
    })),
  ];
}
