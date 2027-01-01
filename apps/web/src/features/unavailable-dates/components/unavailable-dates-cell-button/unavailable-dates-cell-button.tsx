import type { StaffMember } from '@rota-ready/shared';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shadcn/components/ui/tooltip';
import { useTooltipAfterFocusScroll } from '@/lib/use-tooltip-after-focus-scroll/use-tooltip-after-focus-scroll';
import { UnavailableDatesButton } from './unavailable-dates-button/unavailable-dates-button';
import { useUnavailableLines } from '@/features/unavailable-dates/hooks/use-unavailable-lines/use-unavailable-lines';

interface UnavailableDatesCellButtonProps {
  venueId: string;
  staffMember: StaffMember;
  onEdit: () => void;
}

export function UnavailableDatesCellButton({ venueId, staffMember, onEdit }: UnavailableDatesCellButtonProps) {
  const lines = useUnavailableLines({ venueId, staffMemberId: staffMember.id });
  const { tooltipProps, triggerProps } = useTooltipAfterFocusScroll();

  if (lines.length === 0) {
    return <UnavailableDatesButton venueId={venueId} staffMember={staffMember} onEdit={onEdit} />;
  }
  return (
    <TooltipProvider>
      <Tooltip {...tooltipProps}>
        <TooltipTrigger asChild {...triggerProps}>
          <UnavailableDatesButton venueId={venueId} staffMember={staffMember} onEdit={onEdit} />
        </TooltipTrigger>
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
