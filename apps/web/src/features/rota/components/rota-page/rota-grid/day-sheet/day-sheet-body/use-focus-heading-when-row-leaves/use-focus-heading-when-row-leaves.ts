import { useState } from 'react';
import { useSheetHeading } from '@/features/rota/components/rota-page/rota-grid/sheet-heading/sheet-heading';

export function useFocusHeadingWhenRowLeaves() {
  const heading = useSheetHeading();
  const [focusHeadingWhenRowLeaves] = useState(() => (row: HTMLDivElement) => () => {
    if (row.contains(document.activeElement)) {
      heading?.current?.focus();
    }
  });
  return focusHeadingWhenRowLeaves;
}
