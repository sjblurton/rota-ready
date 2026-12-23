import { use } from 'react';
import { SideSheetReplacedContext } from '@/lib/side-sheet-replaced/side-sheet-replaced';

export function useSideSheetFocusReturn(onCloseAutoFocus: ((event: Event) => void) | undefined) {
  const wasReplaced = use(SideSheetReplacedContext);

  return function returnFocus(event: Event) {
    if (wasReplaced()) {
      event.preventDefault();
      return;
    }
    onCloseAutoFocus?.(event);
  };
}
