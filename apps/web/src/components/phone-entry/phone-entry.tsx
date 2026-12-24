import type { Ref } from 'react';
import { Item } from '@/components/item/item';
import { ItemActions } from '@/components/item-actions/item-actions';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemTitle } from '@/components/item-title/item-title';
import { Button } from '@/shadcn/components/ui/button';

type PhoneEntryProps = {
  title: string;
  note?: string | null;
  removeText: string;
  removeLabel: string;
  removeRef: Ref<HTMLButtonElement>;
  isRemoving: boolean;
  onRemove: () => void;
};

export function PhoneEntry({ title, note, removeText, removeLabel, removeRef, isRemoving, onRemove }: PhoneEntryProps) {
  return (
    <Item role="listitem" layout="entry-row">
      <ItemContent layout="entry">
        <ItemTitle look="name" showsAll>
          {title}
        </ItemTitle>
        {note && <ItemDescription look="note">{note}</ItemDescription>}
      </ItemContent>
      <ItemActions>
        <Button
          ref={removeRef}
          variant="ghost"
          className="-mr-2 h-11 px-2 text-base font-semibold aria-disabled:opacity-50"
          aria-label={removeLabel}
          aria-disabled={isRemoving}
          onClick={isRemoving ? undefined : onRemove}
        >
          {removeText}
        </Button>
      </ItemActions>
    </Item>
  );
}
