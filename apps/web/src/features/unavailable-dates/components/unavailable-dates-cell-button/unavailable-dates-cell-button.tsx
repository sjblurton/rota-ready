import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shadcn/components/ui/tooltip';
import { UnavailableDatesSummary } from '@/features/unavailable-dates/components/unavailable-dates-summary/unavailable-dates-summary';
import { useUnavailableDatesSummaryText } from '@/features/unavailable-dates/hooks/use-unavailable-dates-summary-text/use-unavailable-dates-summary-text';
import { useUnavailableLines } from '@/features/unavailable-dates/hooks/use-unavailable-lines/use-unavailable-lines';

interface UnavailableDatesCellButtonProps {
  venueId: string;
  staffMember: StaffMember;
  onEdit: () => void;
}

export function UnavailableDatesCellButton({ venueId, staffMember, onEdit }: UnavailableDatesCellButtonProps) {
  const { t } = useTranslation();
  const lines = useUnavailableLines({ venueId, staffMemberId: staffMember.id });
  const summary = useUnavailableDatesSummaryText(venueId, staffMember);

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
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
        </TooltipTrigger>
        {lines.length > 0 && (
          <TooltipContent>
            <ul>
              {lines.map(({ key, full }) => (
                <li key={key}>{full}</li>
              ))}
            </ul>
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  );
}
