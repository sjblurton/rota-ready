import { CalendarX, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shadcn/components/ui/tooltip';
import { useUnavailableDateText } from '@/features/unavailable-dates/hooks/unavailable-date-text/unavailable-date-text';
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';
import { usePartDayTimes } from '@/features/rota/components/rota-page/use-part-day-times/use-part-day-times';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

type UnavailableDayCueProps = { venueId: string; unavailable: UnavailableDay };

export function UnavailableDayCue({ venueId, unavailable }: UnavailableDayCueProps) {
  const { t } = useTranslation();
  const { withNoteOf } = useUnavailableDateText(venueId);
  const { summaryOf } = useUnavailableEveryWeekText();
  const partDayTimes = usePartDayTimes();
  const times = partDayTimes(unavailable.everyWeek);
  const Icon = unavailable.allDay ? CalendarX : Clock;
  const lines = [
    ...unavailable.dates.map((entry) => ({ key: entry.id, text: withNoteOf(entry) })),
    ...unavailable.everyWeek.map((entry) => ({ key: entry.id, text: summaryOf(entry) })),
  ];

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-1 rounded-sm text-left text-xs font-semibold outline-ring/50 focus-visible:ring-2"
            aria-label={unavailable.allDay ? undefined : t('rota.unavailableDay.partDayLabel', { times })}
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            {unavailable.allDay ? t('rota.unavailableDay.allDay') : times}
          </button>
        </TooltipTrigger>
        <TooltipContent>
          <ul>
            {lines.map(({ key, text }) => (
              <li key={key}>{text}</li>
            ))}
          </ul>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
