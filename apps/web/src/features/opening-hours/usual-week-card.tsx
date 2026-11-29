import { WEEKDAYS, type Weekday } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { EditOpeningHoursDialog } from '@/features/opening-hours/edit-opening-hours-dialog';
import { openingHoursBarSegments } from '@/features/opening-hours/opening-hours-bar';
import { useOpeningDay } from '@/features/opening-hours/opening-hours-queries';
import { CloseDownTimeForm } from '@/features/venues/close-down-time-form';

export function UsualWeekCard({ venueId }: { venueId: string }) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('openingHours.usualWeek.title')}</h2>
        </CardTitle>
        <CardDescription>{t('openingHours.usualWeek.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7">
          {WEEKDAYS.map((weekday) => (
            <OpeningDayColumn key={weekday} venueId={venueId} weekday={weekday} />
          ))}
        </ol>
        <CloseDownTimeForm venueId={venueId} />
      </CardContent>
    </Card>
  );
}

function OpeningDayColumn({ venueId, weekday }: { venueId: string; weekday: Weekday }) {
  const { t } = useTranslation();
  const { periods } = useOpeningDay(venueId, weekday);
  const closed = periods.length === 0;

  return (
    <li
      aria-label={t(`openingHours.weekday.${weekday}`)}
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-lg border p-2',
        closed && 'bg-muted/50 text-muted-foreground',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="font-semibold break-words">{t(`openingHours.weekday.${weekday}`)}</h3>
        <EditOpeningHoursDialog venueId={venueId} weekday={weekday} />
      </div>
      <div aria-hidden className="relative h-3 overflow-hidden rounded-sm bg-muted">
        {openingHoursBarSegments(periods).map(({ leftPercent, widthPercent }) => (
          <div
            key={leftPercent}
            className="absolute inset-y-0 rounded-sm bg-primary"
            style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }}
          />
        ))}
      </div>
      {closed ? (
        <p className="text-sm">{t('openingHours.closedEveryWeek')}</p>
      ) : (
        <ul className="flex flex-col text-sm">
          {periods.map(({ opensAt, closesAt }) => (
            <li key={opensAt}>{t('openingHours.period', { opensAt, closesAt })}</li>
          ))}
        </ul>
      )}
    </li>
  );
}
