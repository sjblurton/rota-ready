import { formatLocalDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/shadcn/components/ui/item';
import {
  dayEditButtonId,
  daySheetWorkingHeadingId,
} from '@/features/rota/components/focus-target-ids/focus-target-ids';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { EditShiftDialog } from '../../../edit-shift-dialog/edit-shift-dialog';
import type { DayPerson } from '../../day-people/day-people';
import { focusHeadingWhenRowLeaves } from '../focus-heading-when-row-leaves/focus-heading-when-row-leaves';

interface WorkingRowProps {
  rotaRef: RotaRef;
  person: DayPerson;
  date: string;
}

function focusWorkingHeadingWhenEditButtonIsGone(shiftId: string) {
  return (event: Event) => {
    if (document.getElementById(dayEditButtonId(shiftId))) {
      return;
    }
    event.preventDefault();
    document.getElementById(daySheetWorkingHeadingId)?.focus();
  };
}

export function WorkingRow({ rotaRef, person: { staffMember, shifts }, date }: WorkingRowProps) {
  const { t } = useTranslation();
  return (
    <Item ref={focusHeadingWhenRowLeaves} role="listitem" size="sm" className="px-0">
      <ItemContent>
        <ItemTitle>{staffMember.name}</ItemTitle>
        {shifts.map(({ shift, times }) => (
          <ItemDescription key={shift.id}>
            {shift.role}, {times}
          </ItemDescription>
        ))}
      </ItemContent>
      <ItemActions className="flex-col">
        {shifts.map(({ shift, times }) => (
          <EditShiftDialog
            key={shift.id}
            rotaRef={rotaRef}
            shift={shift}
            times={times}
            onCloseAutoFocus={focusWorkingHeadingWhenEditButtonIsGone(shift.id)}
          >
            <Button
              type="button"
              variant="outline"
              id={dayEditButtonId(shift.id)}
              aria-label={t('rota.editShift.label', { name: staffMember.name, day: formatLocalDate(date), times })}
            >
              {t('rota.daySheet.edit')}
            </Button>
          </EditShiftDialog>
        ))}
      </ItemActions>
    </Item>
  );
}
