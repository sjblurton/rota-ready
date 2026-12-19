import { type Weekday } from '@rota-ready/shared';
import { EditDayForm } from '../edit-day-form/edit-day-form';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { useShiftNeedsOn } from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';

type EditDayWithShiftNeedsProps = {
  department: DepartmentRef;
  weekday: Weekday;
  onDone: () => void;
};

export function EditDayWithShiftNeeds({ department, weekday, onDone }: EditDayWithShiftNeedsProps) {
  const shiftNeeds = useShiftNeedsOn(department, weekday);
  return <EditDayForm department={department} weekday={weekday} shiftNeeds={shiftNeeds} onDone={onDone} />;
}
