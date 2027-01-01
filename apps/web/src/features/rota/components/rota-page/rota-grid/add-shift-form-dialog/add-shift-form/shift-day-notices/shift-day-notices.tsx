import { ShiftWarningsLine } from '@/features/rota/components/rota-page/rota-grid/shift-warnings-line/shift-warnings-line';
import { useShiftDayNotices, type UseShiftDayNoticesArguments } from './use-shift-day-notices';

export function ShiftDayNotices(props: UseShiftDayNoticesArguments) {
  return <ShiftWarningsLine warnings={useShiftDayNotices(props)} />;
}
