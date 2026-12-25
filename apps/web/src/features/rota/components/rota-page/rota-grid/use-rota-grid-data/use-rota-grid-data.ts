import { rotaStatus } from '@rota-ready/shared';
import { rotaDaysOf } from '@/features/rota/components/rota-days/rota-days';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { layOutShifts } from '@/features/rota/components/rota-page/rota-grid/shift-layout/shift-layout';
import { useUnavailableOnRota } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';

type UseRotaGridDataArguments = { rotaRef: RotaRef; today: string };

export function useRotaGridData({ rotaRef, today }: UseRotaGridDataArguments) {
  const week = useRotaWeek(rotaRef);
  const {
    status,
    shifts,
    removedShifts,
    closedDates,
    bankHolidays,
    staffMembersRemovedFromRota,
    otherDepartmentShifts,
  } = week;
  const days = rotaDaysOf({ weekStart: rotaRef.weekStart, today, closedDates, bankHolidays });
  const { options: shiftTimesFormat } = useShiftTimesFormat(week.timeZone);
  return {
    ...week,
    days,
    showResponses: status === rotaStatus.published,
    weekEnded: days.every(({ isPast }) => isPast),
    unavailableOn: useUnavailableOnRota(rotaRef),
    shiftsIn: layOutShifts(shifts, shiftTimesFormat),
    removedShiftsIn: layOutShifts(removedShifts, shiftTimesFormat),
    otherDepartmentShiftsIn: layOutShifts(otherDepartmentShifts, shiftTimesFormat),
    removedFromRota: new Set(staffMembersRemovedFromRota.map(({ id }) => id)),
    shiftTimesFormat,
  };
}
