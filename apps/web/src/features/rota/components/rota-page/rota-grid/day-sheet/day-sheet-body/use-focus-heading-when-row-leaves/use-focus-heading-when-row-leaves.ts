import { useDaySheetHeading } from '@/features/rota/components/rota-page/rota-grid/day-sheet-heading/day-sheet-heading';

export function useFocusHeadingWhenRowLeaves() {
  const heading = useDaySheetHeading();
  return (row: HTMLDivElement) => () => {
    if (row.contains(document.activeElement)) {
      heading?.current?.focus();
    }
  };
}
