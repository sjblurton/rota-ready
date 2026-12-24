import { formatLocalDate, type Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/shadcn/components/ui/item';
import { dayEditButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { EditShiftDialog } from '../../../edit-shift-dialog/edit-shift-dialog';
import type { DayPerson } from '../../day-people/day-people';
import { UnavailableDayBadge } from '../unavailable-day-badge/unavailable-day-badge';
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
  person: { staffMember, shifts, unavailable },
  date,
  onAddAnother,
}: WorkingRowProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const focusTargets = useRotaFocusTargets();
  const focusHeadingWhenRowLeaves = useFocusHeadingWhenRowLeaves();
  return (
    <Item ref={focusHeadingWhenRowLeaves} role="listitem" size="sm" className="px-0">
      <ItemContent>
        <ItemTitle>{staffMember.name}</ItemTitle>
        {shifts.map(({ shift, times }) => (
          <ItemDescription key={shift.id}>
            {shift.role}, {times}
          </ItemDescription>
        ))}
        {isPhone && unavailable && !unavailable.allDay && <UnavailableDayBadge unavailable={unavailable} />}
      </ItemContent>
      <ItemActions className="flex-col">
        {shifts.map(({ shift, times }) => (
          <EditShiftDialog key={shift.id} rotaRef={rotaRef} shift={shift} times={times} onAddAnother={onAddAnother}>
            <Button
              type="button"
              variant="outline"
              ref={focusTargets.register(dayEditButtonId(shift.id))}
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
