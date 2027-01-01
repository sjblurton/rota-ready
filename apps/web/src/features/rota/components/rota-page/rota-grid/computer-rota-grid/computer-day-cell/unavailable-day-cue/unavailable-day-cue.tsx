import { CalendarX, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shadcn/components/ui/tooltip';
import { useTooltipAfterFocusScroll } from '@/lib/use-tooltip-after-focus-scroll/use-tooltip-after-focus-scroll';
import { UnavailableDayLines } from '@/features/rota/components/rota-page/rota-grid/unavailable-day-lines/unavailable-day-lines';
import { usePartDayTimes } from '@/features/rota/components/rota-page/use-part-day-times/use-part-day-times';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

const toneClassNames = {
  marked: 'font-semibold text-unavailable-foreground',
  onFill: 'font-semibold text-unavailable-part-foreground',
  quiet: 'text-muted-foreground',
};

type UnavailableDayCueProps = { venueId: string; unavailable: UnavailableDay; tone: keyof typeof toneClassNames };

export function UnavailableDayCue({ venueId, unavailable, tone }: UnavailableDayCueProps) {
  const { t } = useTranslation();
  const partDayTimes = usePartDayTimes();
  const { tooltipProps, triggerProps } = useTooltipAfterFocusScroll();
  const times = partDayTimes(unavailable.everyWeek);
  const Icon = unavailable.allDay ? CalendarX : Clock;
  return (
    <TooltipProvider>
      <Tooltip {...tooltipProps}>
        <TooltipTrigger asChild {...triggerProps}>
          <button
            type="button"
            className={cn(
              'flex items-center gap-1 rounded-sm text-left text-xs outline-ring/50 focus-visible:ring-2',
              toneClassNames[tone],
            )}
            aria-label={unavailable.allDay ? undefined : t('rota.unavailableDay.partDayLabel', { times })}
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            {unavailable.allDay ? t('rota.unavailableDay.allDay') : times}
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <UnavailableDayLines venueId={venueId} unavailable={unavailable} />
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
