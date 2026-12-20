import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useUnavailableLines } from '@/features/unavailable-dates/hooks/use-unavailable-lines/use-unavailable-lines';

export function useUnavailableDatesSummaryText(
  venueId: string,
  staffMember: StaffMember,
): { text: string; isNone: boolean } {
  const { t } = useTranslation();
  const lines = useUnavailableLines({ venueId, staffMemberId: staffMember.id });

  if (lines.length === 0) {
    return { text: t('unavailableDates.none'), isNone: true };
  }
  return { text: lines.map(({ short }) => short).join(', '), isNone: false };
}
