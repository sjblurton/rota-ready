import { departmentHours, type Department, type SpecialDay } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shadcn/components/ui/card';
import { Separator } from '@/shadcn/components/ui/separator';
import { BankHolidaysSection } from '@/features/bank-holidays/components/bank-holidays-section/bank-holidays-section';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { AddSpecialDayDialog, EditSpecialDayDialog } from '@/features/special-days/components/special-day-dialog/special-day-dialog';
import { periodsText } from '@/features/special-days/utils/special-day-hours-text/special-day-hours-text';
import { shownDateOf } from '@/features/special-days/utils/special-day-shown-date/special-day-shown-date';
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

function departmentHoursText(t: TFunction, choice: SpecialDay['departments'][number], department: string): string {
  if (choice.hours === departmentHours.usual) return t('specialDays.departmentUsual', { department });
  if (choice.hours === departmentHours.closed) return t('specialDays.departmentClosed', { department });
  return t('specialDays.departmentOpen', { department, periods: periodsText(t, choice.periods) });
}

function departmentsThatDiffer(t: TFunction, specialDay: SpecialDay, departments: Department[]): string[] {
  return departments.flatMap(({ id, name }) => {
    const choice = specialDay.departments.find(({ departmentId }) => departmentId === id);
    return choice ? [departmentHoursText(t, choice, name)] : [];
  });
}

interface SpecialDayRowProps {
  venueId: string;
  specialDay: SpecialDay;
  departments: Department[];
}

function SpecialDayRow({ venueId, specialDay, departments }: SpecialDayRowProps) {
  const { t } = useTranslation();
  const closed = specialDay.periods.length === 0;
  const periods = periodsText(t, specialDay.periods);
  const differingDepartments = departmentsThatDiffer(t, specialDay, departments);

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
        {differingDepartments.length > 0 && (
          <span className="basis-full text-sm text-muted-foreground">
            {differingDepartments.join(' · ')}
          </span>
        )}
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
