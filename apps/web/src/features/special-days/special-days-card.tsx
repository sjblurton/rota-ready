import type { SpecialDay } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { BankHolidaysSection } from '@/features/bank-holidays/bank-holidays-section';
import { AddSpecialDayDialog, EditSpecialDayDialog } from '@/features/special-days/special-day-dialog';
import { shownDateOf } from '@/features/special-days/special-day-shown-date';
import { specialDaysQuery } from '@/features/special-days/special-day-queries';

export function SpecialDaysCard({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t('specialDays.cardTitle')}</h2>
        </CardTitle>
        <CardDescription>{t('specialDays.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {specialDays.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('specialDays.empty')}</p>
        ) : (
          <ul aria-label={t('specialDays.title')} className="divide-y rounded-md border">
            {specialDays.map((specialDay) => (
              <SpecialDayRow key={specialDay.id} venueId={venueId} specialDay={specialDay} />
            ))}
          </ul>
        )}
        <AddSpecialDayDialog venueId={venueId} />
        <Separator />
        <BankHolidaysSection venueId={venueId} />
      </CardContent>
    </Card>
  );
}

function SpecialDayRow({ venueId, specialDay }: { venueId: string; specialDay: SpecialDay }) {
  const { t } = useTranslation();
  const closed = specialDay.periods.length === 0;
  const periods = specialDay.periods.map((period) => t('openingHours.period', period)).join(', ');

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
      <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="font-medium">{shownDateOf(specialDay)}</span>
        {specialDay.repeatsEveryYear && (
          <span className="text-muted-foreground">
            {specialDay.followsBankHoliday
              ? t('specialDays.everyYearOn', { title: specialDay.followsBankHoliday.title })
              : t('specialDays.everyYear')}
          </span>
        )}
        {specialDay.note && <span className="break-words text-muted-foreground">{specialDay.note}</span>}
      </span>
      <span className="flex items-center gap-2">
        <Badge variant={closed ? 'destructive' : 'secondary'}>
          {closed ? t('specialDays.closed') : t('specialDays.openFor', { periods })}
        </Badge>
        <EditSpecialDayDialog venueId={venueId} specialDay={specialDay} />
      </span>
    </li>
  );
}
