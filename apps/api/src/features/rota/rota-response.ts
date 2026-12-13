import { restRule, rotaSchema } from '@rota-ready/shared';
import type { RotaCloses, RotaService } from './rota-service.js';
import type { RestWarning } from './shift-warnings.js';
import { toRemovedShift, toShift, toShiftTimes } from './shift-response.js';

function toRestWarning(warning: RestWarning, departmentId: string) {
  if (warning.rule === restRule.weekly_rest) return warning;
  const { otherShift, ...daily } = warning;
  return {
    ...daily,
    otherShift: {
      ...toShiftTimes(otherShift),
      department: otherShift.departmentId === departmentId ? null : otherShift.department.name,
    },
  };
}

function toDepartmentCloses({ days, ...departmentCloses }: RotaCloses) {
  return {
    ...departmentCloses,
    days: days.map(({ closesAt, ...day }) => ({ ...day, closesAt: closesAt.map((closeAt) => closeAt.toISOString()) })),
  };
}

export function toRotaResponse(
  {
    rota,
    rows,
    shifts,
    removedShifts,
    closedDates,
    bankHolidays,
    restWarnings,
    maximumHoursWarnings,
    unavailableWarnings,
    unavailable,
    closes,
  }: Awaited<ReturnType<RotaService['get']>>,
  { weekStart, departmentId, now }: { weekStart: string; departmentId: string; now: Date },
) {
  return rotaSchema.parse({
    weekStart,
    status: rota.status,
    rows: rows.map((staffMemberId) => ({ staffMemberId })),
    shifts: shifts.map(({ shift, ...closeWarnings }) => toShift(shift, rota.status, now, closeWarnings)),
    removedShifts: removedShifts.map(toRemovedShift),
    closedDates,
    bankHolidays,
    restWarnings: restWarnings.map((warning) => toRestWarning(warning, departmentId)),
    maximumHoursWarnings,
    unavailableWarnings,
    unavailable,
    closes: closes.map(toDepartmentCloses),
  });
}
