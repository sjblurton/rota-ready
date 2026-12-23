import { daySheetWorkingHeadingId } from '@/features/rota/components/focus-target-ids/focus-target-ids';

export function focusHeadingWhenRowLeaves(row: HTMLDivElement) {
  return () => {
    if (row.contains(document.activeElement)) {
      document.getElementById(daySheetWorkingHeadingId)?.focus();
    }
  };
}
