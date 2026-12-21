import { departmentHours, type Department, type SpecialDay } from '@rota-ready/shared';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/shadcn/components/ui/item';
import { periodsText } from '@/features/special-days/utils/special-day-hours-text/special-day-hours-text';
import { shownDateOf } from './special-day-shown-date/special-day-shown-date';
import { EditSpecialDayDialog } from './edit-special-day-dialog/edit-special-day-dialog';

function departmentHoursText(t: TFunction, choice: SpecialDay['departments'][number], department: string): string {
  if (choice.hours === departmentHours.usual) {
    return t('specialDays.departmentUsual', { department });
  }
  if (choice.hours === departmentHours.closed) {
    return t('specialDays.departmentClosed', { department });
  }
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

export function SpecialDayRow({ venueId, specialDay, departments }: SpecialDayRowProps) {
  const { t } = useTranslation();
  const isClosed = specialDay.periods.length === 0;
  const periods = periodsText(t, specialDay.periods);
  const differingDepartments = departmentsThatDiffer(t, specialDay, departments);

  return (
    <Item role="listitem" variant="outline" size="sm" className="justify-between">
      <ItemContent className="min-w-0 flex-row flex-wrap items-baseline gap-x-2">
        <ItemTitle className="line-clamp-none">{shownDateOf(specialDay)}</ItemTitle>
        {specialDay.repeatsEveryYear && (
          <ItemDescription className="line-clamp-none">
            {specialDay.followsBankHoliday
              ? t('specialDays.everyYearOn', { title: specialDay.followsBankHoliday.title })
              : t('specialDays.everyYear')}
          </ItemDescription>
        )}
        {specialDay.note && (
          <ItemDescription className="line-clamp-none break-words">{specialDay.note}</ItemDescription>
        )}
        {differingDepartments.length > 0 && (
          <ItemDescription className="line-clamp-none basis-full">{differingDepartments.join(' · ')}</ItemDescription>
        )}
      </ItemContent>
      <ItemActions>
        <Badge variant={isClosed ? 'destructive' : 'secondary'}>
          {isClosed ? t('specialDays.closed') : t('specialDays.openFor', { periods })}
        </Badge>
        <EditSpecialDayDialog venueId={venueId} specialDay={specialDay} />
      </ItemActions>
    </Item>
  );
}
