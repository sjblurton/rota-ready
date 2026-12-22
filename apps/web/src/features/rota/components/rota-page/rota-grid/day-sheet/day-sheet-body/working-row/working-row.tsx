import { formatLocalDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/shadcn/components/ui/item';
import { dayEditButtonId } from '@/features/rota/components/focus-target-ids/focus-target-ids';
import type { WorkingShift } from '../../day-people/day-people';

interface WorkingRowProps {
  working: WorkingShift;
  date: string;
  onEdit: () => void;
}

export function WorkingRow({ working: { staffMember, shiftInCell }, date, onEdit }: WorkingRowProps) {
  const { t } = useTranslation();
  const { shift, times } = shiftInCell;
  return (
    <Item role="listitem" size="sm" className="px-0">
      <ItemContent>
        <ItemTitle>{staffMember.name}</ItemTitle>
        <ItemDescription>
          {shift.role}, {times}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          type="button"
          variant="outline"
          id={dayEditButtonId(shift.id)}
          aria-label={t('rota.editShift.label', { name: staffMember.name, day: formatLocalDate(date), times })}
          onClick={onEdit}
        >
          {t('rota.daySheet.edit')}
        </Button>
      </ItemActions>
    </Item>
  );
}
