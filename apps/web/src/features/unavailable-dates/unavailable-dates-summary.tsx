import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useNotEndedUnavailableDatesOf } from '@/features/unavailable-dates/unavailable-date-queries';
import { useUnavailableDateText } from '@/features/unavailable-dates/unavailable-date-text';

interface UnavailableDatesSummaryProps {
  venueId: string;
  staffMember: StaffMember;
}

export function UnavailableDatesSummary({ venueId, staffMember }: UnavailableDatesSummaryProps) {
  const { t } = useTranslation();
  const unavailableDates = useNotEndedUnavailableDatesOf(venueId, staffMember.id);
  const { datesOf } = useUnavailableDateText();

  if (unavailableDates.length === 0) {
    return <span className="text-muted-foreground">{t('unavailableDates.none')}</span>;
  }
  return <>{unavailableDates.map(datesOf).join(', ')}</>;
}

export function UnavailableDatesCellButton({
  venueId,
  staffMember,
  onEdit,
}: UnavailableDatesSummaryProps & { onEdit: () => void }) {
  const { t } = useTranslation();
  const unavailableDates = useNotEndedUnavailableDatesOf(venueId, staffMember.id);
  const { withNoteOf } = useUnavailableDateText();

  const button = (
    <Button
      variant="ghost"
      aria-label={t('unavailableDates.editLabel', { name: staffMember.name })}
      className="h-auto min-h-12 w-full max-w-56 justify-start rounded-none p-2 font-normal"
      onClick={onEdit}
    >
      <span className="truncate">
        <UnavailableDatesSummary venueId={venueId} staffMember={staffMember} />
      </span>
    </Button>
  );

  if (unavailableDates.length === 0) return button;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent>
          <ul>
            {unavailableDates.map((unavailableDate) => (
              <li key={unavailableDate.id}>{withNoteOf(unavailableDate)}</li>
            ))}
          </ul>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
