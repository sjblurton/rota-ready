import {
  unavailableOn,
  unavailableTimeOf,
  type UnavailableDate,
  type UnavailableEveryWeek,
  type UnavailableOnDay,
  type UnavailableTimes,
  unavailableTimeSchema,
} from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { CalendarX, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shadcn/components/ui/tooltip';
import { unavailableDatesQuery } from '@/features/unavailable-dates/queries/unavailable-date-queries/unavailable-date-queries';
import { useUnavailableDateText } from '@/features/unavailable-dates/hooks/unavailable-date-text/unavailable-date-text';
import { unavailableEveryWeekQuery } from '@/features/unavailable-every-week/queries/unavailable-every-week-queries/unavailable-every-week-queries';
import { useUnavailableEveryWeekText } from '@/features/unavailable-every-week/hooks/unavailable-every-week-text/unavailable-every-week-text';

export type UnavailableDay = UnavailableOnDay<UnavailableDate, UnavailableEveryWeek>;

export function useUnavailableOnRota(venueId: string) {
  const { data: dates } = useSuspenseQuery(unavailableDatesQuery(venueId));
  const { data: everyWeek } = useSuspenseQuery(unavailableEveryWeekQuery(venueId));
  return {
    dates,
    everyWeek,
    on: (staffMemberId: string, localDate: string): UnavailableDay | null =>
      unavailableOn(localDate, {
        dates: dates.filter((entry) => entry.staffMemberId === staffMemberId),
        everyWeek: everyWeek.filter((entry) => entry.staffMemberId === staffMemberId),
      }),
  };
}

export function unavailableDayCellClassName(unavailable: UnavailableDay | null) {
  if (!unavailable) return null;
  return unavailable.allDay ? 'day-unavailable' : 'day-unavailable-part';
}

export function usePartDayTimes() {
  const { t, i18n } = useTranslation();
  return (everyWeek: UnavailableTimes[]) =>
    new Intl.ListFormat(i18n.language).format(
      everyWeek
      .flatMap((entry) => {
        const time = unavailableTimeOf(entry);
        if (time === unavailableTimeSchema.enum.all_day) return [];
        return [t(`rota.unavailableDay.${time}`, { startsAt: entry.startsAt ?? '', endsAt: entry.endsAt ?? '' })];
      }),
    );
}

export function UnavailableDayCue({ venueId, unavailable }: { venueId: string; unavailable: UnavailableDay }) {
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
