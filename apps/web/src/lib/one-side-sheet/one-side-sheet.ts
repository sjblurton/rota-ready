import { createContext, useRef } from 'react';

let closeLastOpened: (() => void) | undefined;

function replaceLastOpened(close: () => void) {
  closeLastOpened?.();
  closeLastOpened = close;
}

export const WasReplacedContext = createContext<() => boolean>(() => false);

export function useOneSideSheet(onOpenChange: (isOpen: boolean) => void) {
  const wasReplacedReference = useRef(false);

  function closeAsReplaced() {
    wasReplacedReference.current = true;
    onOpenChange(false);
  }

  function changeOpen(isNextOpen: boolean) {
    if (isNextOpen) {
      replaceLastOpened(closeAsReplaced);
      wasReplacedReference.current = false;
    }
    onOpenChange(isNextOpen);
  }

  function wasReplaced() {
    return wasReplacedReference.current;
  }

  return { changeOpen, wasReplaced };
}
