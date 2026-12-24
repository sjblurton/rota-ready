import type { RefObject } from 'react';
import { neighbourOf } from '@/lib/neighbour-of/neighbour-of';
import { useElementReferences } from '@/lib/use-element-references/use-element-references';

export function useFocusAfterRemoving(items: { id: string }[], whenNoneLeft: RefObject<HTMLElement | null>) {
  const rowButtons = useElementReferences();

  function focusAfterRemoving(removedId: string) {
    const neighbour = neighbourOf(items, removedId);
    const target = neighbour ? rowButtons.find(neighbour.id) : whenNoneLeft.current;
    target?.focus();
  }

  return { removeRef: rowButtons.register, focusAfterRemoving };
}
