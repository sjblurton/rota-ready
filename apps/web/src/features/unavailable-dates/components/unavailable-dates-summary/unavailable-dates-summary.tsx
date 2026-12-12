import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shadcn/components/ui/tooltip';
import { useNotEndedUnavailableDatesOf } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { useUnavailableDateText } from '@/features/unavailable-dates/hooks/unavailable-date-text/unavailable-date-text';
import { useUnavailableEveryWeekOf } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';

interface UnavailableDatesSummaryProps {
  venueId: string;
  staffMember: StaffMember;
}

function useUnavailableLines(venueId: string, staffMemberId: string) {
  const everyWeek = useUnavailableEveryWeekOf(venueId, staffMemberId);
  const unavailableDates = useNotEndedUnavailableDatesOf(venueId, staffMemberId);
  const { summaryOf } = useUnavailableEveryWeekText();
  const { datesOf, withNoteOf } = useUnavailableDateText(venueId);
  return [
    ...everyWeek.map((entry) => ({ key: entry.id, short: summaryOf(entry), full: summaryOf(entry) })),
    ...unavailableDates.map((entry) => ({ key: entry.id, short: datesOf(entry), full: withNoteOf(entry) })),
  ];
}

function useUnavailableDatesSummaryText(venueId: string, staffMember: StaffMember): { text: string; isNone: boolean } {
  const { t } = useTranslation();
  const lines = useUnavailableLines(venueId, staffMember.id);

  if (lines.length === 0) return { text: t('unavailableDates.none'), isNone: true };
  return { text: lines.map(({ short }) => short).join(', '), isNone: false };
}

export function UnavailableDatesSummary({ venueId, staffMember }: UnavailableDatesSummaryProps) {
  const { text, isNone } = useUnavailableDatesSummaryText(venueId, staffMember);
  return isNone ? <span className="text-muted-foreground">{text}</span> : <>{text}</>;
}

export function UnavailableDatesCellButton({
  venueId,
  staffMember,
  onEdit,
}: UnavailableDatesSummaryProps & { onEdit: () => void }) {
  const { t } = useTranslation();
  const lines = useUnavailableLines(venueId, staffMember.id);
  const summary = useUnavailableDatesSummaryText(venueId, staffMember);

  const button = (
    <Button
      variant="ghost"
      aria-label={t('unavailableDates.editLabel', { dates: summary.text, name: staffMember.name })}
      className="h-auto min-h-12 w-full max-w-56 justify-start rounded-none p-2 font-normal"
      onClick={onEdit}
    >
      <span className="truncate">
        <UnavailableDatesSummary venueId={venueId} staffMember={staffMember} />
      </span>
    </Button>
  );

  if (lines.length === 0) return button;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent>
          <ul>
            {lines.map(({ key, full }) => (
              <li key={key}>{full}</li>
            ))}
          </ul>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
