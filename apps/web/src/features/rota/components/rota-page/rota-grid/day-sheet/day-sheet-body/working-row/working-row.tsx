import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from '@/shadcn/components/ui/item';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { EditShiftDialog } from '../../../edit-shift-dialog/edit-shift-dialog';
import type { WorkingShift } from '../../day-people/day-people';

interface WorkingRowProps {
  rotaRef: RotaRef;
  working: WorkingShift;
}

export function WorkingRow({ rotaRef, working: { staffMember, shiftInCell } }: WorkingRowProps) {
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
        <EditShiftDialog rotaRef={rotaRef} shift={shift} times={times} layout="day" />
      </ItemActions>
    </Item>
  );
}
