import { useState } from 'react';
import { useDaySheetHeading } from '@/features/rota/components/rota-page/rota-grid/day-sheet-heading/day-sheet-heading';

export function useFocusHeadingWhenRowLeaves() {
  const heading = useDaySheetHeading();
  const [focusHeadingWhenRowLeaves] = useState(() => (row: HTMLDivElement) => () => {
    if (row.contains(document.activeElement)) {
      heading?.current?.focus();
    }
  });
  return focusHeadingWhenRowLeaves;
}
