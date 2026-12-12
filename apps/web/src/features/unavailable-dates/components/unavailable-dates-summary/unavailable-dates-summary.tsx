import type { StaffMember } from '@rota-ready/shared';
import { useUnavailableDatesSummaryText } from '@/features/unavailable-dates/hooks/use-unavailable-dates-summary-text/use-unavailable-dates-summary-text';

interface UnavailableDatesSummaryProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableDatesSummary({ venueId, staffMember }: UnavailableDatesSummaryProps) {
  const { text, isNone } = useUnavailableDatesSummaryText(venueId, staffMember);
  return isNone ? <span className="text-muted-foreground">{text}</span> : <>{text}</>;
}
