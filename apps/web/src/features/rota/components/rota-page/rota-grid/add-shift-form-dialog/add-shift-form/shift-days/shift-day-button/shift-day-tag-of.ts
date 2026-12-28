import type { ShiftDay } from '@/features/rota/components/rota-page/rota-grid/add-shift-form-dialog/add-shift-form/shift-day-plan/shift-day-plan';

export function shiftDayTagOf({ refusal, closedDay, unavailable, worked }: ShiftDay) {
  if (refusal?.kind === 'overlaps') {
    return 'working';
  }
  if (closedDay) {
    return 'closed';
  }
  if (refusal) {
    return 'late';
  }
  if (unavailable) {
    return unavailable.allDay ? 'off' : 'partOff';
  }
  return worked.length > 0 ? 'working' : null;
}
