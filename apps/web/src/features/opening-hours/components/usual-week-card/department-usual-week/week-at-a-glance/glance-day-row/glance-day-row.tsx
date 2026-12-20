import { Lock, Moon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { lengthLabel } from '@/components/end-time-options/end-time-options';
import { cn } from '@/shadcn/lib/utils';
import { glanceSegmentClassName } from '../glance-segment-style/glance-segment-style';
import { type GlanceDay, type GlanceTick } from '../week-glance-layout/week-glance-layout';

interface GlanceDayRowProps {
  day: GlanceDay;
  ticks: GlanceTick[];
  closeDownMinutes: number;
}

export function GlanceDayRow({ day, ticks, closeDownMinutes }: GlanceDayRowProps) {
  const { t } = useTranslation();
  const isClosed = day.periods.length === 0;
  const isPastMidnight = day.periods.some(({ closesNextDay }) => closesNextDay);

  return (
    <li className="grid grid-cols-[3rem_1fr] items-center gap-2">
      <span className="sr-only">{t(`openingHours.weekday.${day.weekday}`)}</span>
      <span aria-hidden className="flex items-center gap-1 text-sm font-medium">
        {t(`openingHours.weekdayShort.${day.weekday}`)}
        {isPastMidnight && <Moon className="size-3.5" />}
      </span>
      <div
        className={cn(
          'relative h-6 overflow-hidden rounded-sm border',
          isClosed && 'day-closed flex items-center justify-center gap-1 border-closed-border text-xs font-medium',
        )}
      >
        {!isClosed &&
          ticks.map(({ leftPercent, isMidnight }) => (
            <span
              key={leftPercent}
              aria-hidden
              className={cn('absolute inset-y-0', isMidnight ? 'w-0.5 bg-muted-foreground' : 'w-px bg-border')}
              style={{ left: `${leftPercent}%` }}
            />
          ))}
        {day.segments.map(({ kind, leftPercent, widthPercent }) => (
          <span
            key={`${kind}-${leftPercent}`}
            aria-hidden
            className={cn('absolute inset-y-0.5 rounded-sm', glanceSegmentClassName[kind])}
            style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }}
          />
        ))}
        {isClosed && (
          <>
            <Lock aria-hidden className="relative size-3.5" />
            <span className="relative">{t('openingHours.glance.closed')}</span>
          </>
        )}
      </div>
      {day.periods.map(({ opensAt, closesAt, closesNextDay, lengthMinutes }) => (
        <span key={opensAt} className="sr-only">
          {t(closesNextDay ? 'openingHours.glance.periodNextDay' : 'openingHours.glance.period', {
            opensAt,
            closesAt,
            length: lengthLabel(t, lengthMinutes),
          })}
        </span>
      ))}
      {!isClosed && closeDownMinutes > 0 && (
        <span className="sr-only">
          {t('openingHours.glance.closeDown', { length: lengthLabel(t, closeDownMinutes) })}
        </span>
      )}
    </li>
  );
}
