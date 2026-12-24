import type { Weekday } from '@rota-ready/shared';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { useShiftNeedsOn } from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';
import { DayPhoneForm } from '../day-phone-form/day-phone-form';

type DayPhoneFormWithShiftNeedsProps = { department: DepartmentRef; weekday: Weekday; onDone: () => void };

export function DayPhoneFormWithShiftNeeds({ department, weekday, onDone }: DayPhoneFormWithShiftNeedsProps) {
  const shiftNeeds = useShiftNeedsOn(department, weekday);
  return <DayPhoneForm department={department} weekday={weekday} shiftNeeds={shiftNeeds} onDone={onDone} />;
}
