import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardDescription } from '@/components/card-description/card-description';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';
import { ItemGroup } from '@/components/item-group/item-group';
import { Separator } from '@/shadcn/components/ui/separator';
import { BankHolidaysSection } from '@/features/bank-holidays/components/bank-holidays-section/bank-holidays-section';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { AddSpecialDayDialog } from './add-special-day-dialog/add-special-day-dialog';
import { SpecialDayRow } from './special-day-row/special-day-row';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';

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
      <CardContent layout="stack">
        {specialDays.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('specialDays.empty')}</p>
        ) : (
          <ItemGroup aria-label={t('specialDays.title')} layout="cards">
            {specialDays.map((specialDay) => (
              <SpecialDayRow key={specialDay.id} venueId={venueId} specialDay={specialDay} departments={departments} />
            ))}
          </ItemGroup>
        )}
        <AddSpecialDayDialog venueId={venueId} />
        <Separator />
        <BankHolidaysSection venueId={venueId} />
      </CardContent>
    </Card>
  );
}
