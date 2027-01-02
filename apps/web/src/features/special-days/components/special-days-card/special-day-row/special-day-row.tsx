import { departmentHours, type Department, type SpecialDay } from '@rota-ready/shared';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemTitle } from '@/components/item-title/item-title';
import { periodsText } from '@/features/special-days/utils/special-day-hours-text/special-day-hours-text';
import { specialDayKeptPeriods } from '@/features/special-days/utils/special-day-kept-periods/special-day-kept-periods';
import { shownDateOf } from '@/features/special-days/utils/special-day-shown-date/special-day-shown-date';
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
  const keptPeriods = specialDayKeptPeriods(specialDay, departments);
  const isClosed = keptPeriods?.length === 0;
  const differingDepartments = departmentsThatDiffer(t, specialDay, departments);

  return (
    <Item role="listitem" variant="outline" size="sm">
      <ItemContent layout="wrapping-line">
        <ItemTitle showsAll>{shownDateOf(specialDay)}</ItemTitle>
        {specialDay.repeatsEveryYear && (
          <ItemDescription look="full">
            {specialDay.followsBankHoliday
              ? t('specialDays.everyYearOn', { title: specialDay.followsBankHoliday.title })
              : t('specialDays.everyYear')}
          </ItemDescription>
        )}
        {specialDay.note && <ItemDescription look="note">{specialDay.note}</ItemDescription>}
        {differingDepartments.length > 0 && (
          <ItemDescription look="own-line">{differingDepartments.join(' · ')}</ItemDescription>
        )}
      </ItemContent>
      <ItemActions>
        {keptPeriods && (
          <Badge variant={isClosed ? 'destructive' : 'secondary'}>
            {isClosed ? t('specialDays.closed') : t('specialDays.openFor', { periods: periodsText(t, keptPeriods) })}
          </Badge>
        )}
        <EditSpecialDayDialog venueId={venueId} specialDay={specialDay} />
      </ItemActions>
    </Item>
  );
}
