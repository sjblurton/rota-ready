import { use } from 'react';
import { SideSheetIdContext } from '@/components/side-sheet/side-sheet';
import { useSideSheetsContext } from '@/lib/side-sheets/side-sheets';

export function useSideSheetFocusReturn(onCloseAutoFocus: ((event: Event) => void) | undefined) {
  const sheetId = use(SideSheetIdContext);
  const { wasReplaced } = useSideSheetsContext();

  return function returnFocus(event: Event) {
    if (wasReplaced(sheetId)) {
      event.preventDefault();
      return;
    }
    onCloseAutoFocus?.(event);
  };
}
