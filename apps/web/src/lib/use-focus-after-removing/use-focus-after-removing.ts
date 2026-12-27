import type { RefObject } from 'react';
import { useElementReferences } from '@/lib/use-element-references/use-element-references';

function ignoreHeldEnter(target: HTMLElement) {
  const listening = new AbortController();
  const { signal } = listening;
  const stopListening = () => listening.abort();
  target.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Enter' && event.repeat) {
        event.preventDefault();
      }
    },
    { signal },
  );
  target.addEventListener('keyup', stopListening, { signal });
  target.addEventListener('blur', stopListening, { signal });
}

export function useFocusAfterRemoving(items: { id: string }[], whenNoneLeft: RefObject<HTMLElement | null>) {
  const rowButtons = useElementReferences();

  function nearestFreeButton(removedId: string) {
    const index = items.findIndex((item) => item.id === removedId);
    const nearestFirst = [...items.slice(index + 1), ...items.slice(0, index).toReversed()];
    return nearestFirst
      .map((item) => rowButtons.find(item.id))
      .find((button) => button !== undefined && button.ariaDisabled !== 'true');
  }

  function focusAfterRemoving(removedId: string) {
    if (document.activeElement !== rowButtons.find(removedId)) {
      return;
    }
    const target = nearestFreeButton(removedId) ?? whenNoneLeft.current;
    if (!target) {
      return;
    }
    ignoreHeldEnter(target);
    target.focus({ preventScroll: true });
  }

  return { buttonRef: rowButtons.register, focusAfterRemoving };
}
