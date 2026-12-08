import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { BankHolidaysSection } from '@/features/bank-holidays/bank-holidays-section';
import { departmentsQuery } from '@/features/departments/department-queries';
import { AddSpecialDayDialog } from '@/features/special-days/add-special-day-dialog';
import { specialDaysQuery } from '@/features/special-days/special-day-queries';
import { SpecialDayRow } from '@/features/special-days/special-days-card/special-day-row';

export function SpecialDaysCard({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));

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
              <SpecialDayRow key={specialDay.id} venueId={venueId} specialDay={specialDay} departments={departments} />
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
