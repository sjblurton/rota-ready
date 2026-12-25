import { formatLocalDate, type Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { RowButton } from '../../../row-button/row-button';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemTitle } from '@/components/item-title/item-title';
import { dayEditButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { EditShiftDialog } from '../../../edit-shift-dialog/edit-shift-dialog';
import type { DayPerson } from '../../day-people/day-people';
import { OtherDepartmentLines } from '../other-department-lines/other-department-lines';
import { UnavailableDayLine } from '../unavailable-day-line/unavailable-day-line';
import { useFocusHeadingWhenRowLeaves } from '../use-focus-heading-when-row-leaves/use-focus-heading-when-row-leaves';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';

interface WorkingRowProps {
  rotaRef: RotaRef;
  person: DayPerson;
  date: string;
  onAddAnother: (saved: Shift) => void;
}

export function WorkingRow({
  rotaRef,
  person: { staffMember, shifts, elsewhere, unavailable },
  date,
  onAddAnother,
}: WorkingRowProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const focusTargets = useRotaFocusTargets();
  const focusHeadingWhenRowLeaves = useFocusHeadingWhenRowLeaves();
  return (
    <Item ref={focusHeadingWhenRowLeaves} role="listitem" layout="ruled">
      <ItemContent>
        <ItemTitle look="name">{staffMember.name}</ItemTitle>
        {shifts.map(({ shift, times }) => (
          <ItemDescription key={shift.id}>
            {shift.role}, {times}
          </ItemDescription>
        ))}
        <OtherDepartmentLines elsewhere={elsewhere} />
        {isPhone && unavailable && !unavailable.allDay && <UnavailableDayLine unavailable={unavailable} />}
      </ItemContent>
      <ItemActions direction="column">
        {shifts.map(({ shift, times }) => (
          <EditShiftDialog key={shift.id} rotaRef={rotaRef} shift={shift} times={times} onAddAnother={onAddAnother}>
            <RowButton
              ref={focusTargets.register(dayEditButtonId(shift.id))}
              aria-label={t('rota.editShift.label', { name: staffMember.name, day: formatLocalDate(date), times })}
            >
              {t('rota.daySheet.edit')}
            </RowButton>
          </EditShiftDialog>
        ))}
      </ItemActions>
    </Item>
  );
}
