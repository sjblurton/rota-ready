import { type Weekday } from '@rota-ready/shared';
import { EditDayForm } from '../edit-day-form/edit-day-form';
import { type DepartmentRef } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { useShiftNeedsOn } from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';

export function EditDayWithShiftNeeds({
  department,
  weekday,
  onDone,
}: {
  department: DepartmentRef;
  weekday: Weekday;
  onDone: () => void;
}) {
  const shiftNeeds = useShiftNeedsOn(department, weekday);
  return <EditDayForm department={department} weekday={weekday} shiftNeeds={shiftNeeds} onDone={onDone} />;
}
