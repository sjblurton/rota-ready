import { formatLocalDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { RowButton } from '../../../row-button/row-button';
import { WeekHours } from '../../../week-hours/week-hours';
import { dayAddButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemTitle } from '@/components/item-title/item-title';
import type { DayPerson } from '../../day-people/day-people';
import { OtherDepartmentLines } from '../other-department-lines/other-department-lines';
import { UnavailableDayLine } from '../unavailable-day-line/unavailable-day-line';
import { useFocusHeadingWhenRowLeaves } from '../use-focus-heading-when-row-leaves/use-focus-heading-when-row-leaves';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';

interface NotWorkingRowProps {
  person: DayPerson;
  date: string;
  onAdd: () => void;
}

export function NotWorkingRow({
  person: { staffMember, elsewhere, unavailable, hours },
  date,
  onAdd,
}: NotWorkingRowProps) {
  const { t } = useTranslation();
  const focusTargets = useRotaFocusTargets();
  const focusHeadingWhenRowLeaves = useFocusHeadingWhenRowLeaves();
  return (
    <Item ref={focusHeadingWhenRowLeaves} role="listitem" layout="ruled">
      <ItemContent>
        <ItemTitle look="name">{staffMember.name}</ItemTitle>
        <ItemDescription look="full">
          {staffMember.usualRole.name}
          {hours && ', '}
          <WeekHours hours={hours} />
        </ItemDescription>
        <OtherDepartmentLines elsewhere={elsewhere} />
        {unavailable && <UnavailableDayLine unavailable={unavailable} />}
      </ItemContent>
      <ItemActions>
        <RowButton
          ref={focusTargets.register(dayAddButtonId(staffMember.id))}
          aria-label={t('rota.addShift.label', { name: staffMember.name, day: formatLocalDate(date) })}
          onClick={onAdd}
        >
          {t('rota.daySheet.add')}
        </RowButton>
      </ItemActions>
    </Item>
  );
}
