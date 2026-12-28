import { WarningNotices } from '@/features/rota/components/rota-page/rota-grid/warning-notices/warning-notices';
import { useShiftDayNotices, type UseShiftDayNoticesArguments } from './use-shift-day-notices';

export function ShiftDayNotices(props: UseShiftDayNoticesArguments) {
  return <WarningNotices notices={useShiftDayNotices(props)} />;
}
