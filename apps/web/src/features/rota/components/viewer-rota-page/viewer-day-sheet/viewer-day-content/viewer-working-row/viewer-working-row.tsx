import { Item } from '@/components/item/item';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemTitle } from '@/components/item-title/item-title';
import type { ViewerWorkingPerson } from '../viewer-working-on-day/viewer-working-on-day';

export function ViewerWorkingRow({ person: { staffMember, shifts } }: { person: ViewerWorkingPerson }) {
  return (
    <Item role="listitem" layout="ruled">
      <ItemContent>
        <ItemTitle look="name">{staffMember.name}</ItemTitle>
        {shifts.map(({ shift, times }) => (
          <ItemDescription key={shift.id}>{[shift.role, times].filter(Boolean).join(', ')}</ItemDescription>
        ))}
      </ItemContent>
    </Item>
  );
}
