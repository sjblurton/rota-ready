import { restRule, rotaSchema } from '@rota-ready/shared';
import type { ShiftWithDepartment } from '#src/modules/shifts/shift-data.js';
import { toRemovedShift, toShift, toShiftTimes } from '#src/modules/shifts/shift-response.js';
import type { RotaCloses, GetRotaService } from '#src/routes/rota/get-rota/get-rota-service.js';
import type { RestWarning } from '#src/routes/rota/get-rota/service-utils/get-rota-shift-warnings.js';

function toRestWarning(warning: RestWarning, departmentId: string) {
  if (warning.rule === restRule.weekly_rest) {
    return warning;
  }
  const { otherShift, ...daily } = warning;
  return {
    ...daily,
    otherShift: {
      ...toShiftTimes(otherShift),
      department: otherShift.departmentId === departmentId ? null : otherShift.department.name,
    },
  };
}

function toOtherDepartmentShift({ staffMemberId, department, ...times }: ShiftWithDepartment) {
  return { staffMemberId, department: department.name, ...toShiftTimes(times) };
}

function toDepartmentCloses({ days, ...departmentCloses }: RotaCloses) {
  return {
    ...departmentCloses,
    days: days.map(({ closesAt, ...day }) => ({ ...day, closesAt: closesAt.map((closeAt) => closeAt.toISOString()) })),
  };
}

type ToRotaResponseArguments = { weekStart: string; departmentId: string; now: Date };

export function toRotaResponse(
  {
    rota,
    rows,
    shifts,
    removedShifts,
    closedDates,
    bankHolidays,
    specialDays,
    restWarnings,
    hours,
    maximumHoursWarnings,
    otherDepartmentShifts,
    unavailableWarnings,
    unavailable,
    closes,
    lastWeekHasShifts,
  }: Awaited<ReturnType<GetRotaService>>,
  { weekStart, departmentId, now }: ToRotaResponseArguments,
) {
  return rotaSchema.parse({
    weekStart,
    status: rota.status,
    rows: rows.map((staffMemberId) => ({ staffMemberId })),
    shifts: shifts.map(({ shift, ...closeWarnings }) =>
      toShift({ shift, rotaStatus: rota.status, now, closeWarnings }),
    ),
    removedShifts: removedShifts.map(toRemovedShift),
    otherDepartmentShifts: otherDepartmentShifts.map(toOtherDepartmentShift),
    closedDates,
    bankHolidays,
    specialDays,
    restWarnings: restWarnings.map((warning) => toRestWarning(warning, departmentId)),
    hours,
    maximumHoursWarnings,
    unavailableWarnings,
    unavailable,
    closes: closes.map(toDepartmentCloses),
    lastWeekHasShifts,
  });
}
