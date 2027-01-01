import { firstNameOf, formatTime, weekdaySchema, type RefusedShiftDay, closedBy } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import type { ShiftDay } from '@/features/rota/components/rota-page/rota-grid/add-shift-form-dialog/add-shift-form/shift-day-plan/shift-day-plan';

type UseRefusedDayTextArguments = { staffMemberName: string; departmentName: string | null; timeZone: string };

export function useRefusedDayText({ staffMemberName, departmentName, timeZone }: UseRefusedDayTextArguments) {
  const { t } = useTranslation();
  const shiftTimes = useShiftTimesFormat(timeZone);
  const name = firstNameOf(staffMemberName);

  function noCloseText({ closedDay }: ShiftDay) {
    if (closedDay?.closedBy !== closedBy.usualWeek) {
      return closedDay ? t('rota.addDays.reason.closedSpecialDay') : t('rota.addDays.reason.noClose');
    }
    const weekdays = t(`rota.shiftNotice.weekdays.${weekdaySchema.parse(closedDay.weekday)}`);
    return departmentName === null
      ? t('rota.addDays.reason.closed', { weekdays })
      : t('rota.addDays.reason.departmentClosed', { weekdays, department: departmentName });
  }

  function predicted(day: ShiftDay) {
    if (day.refusal?.kind === 'overlaps') {
      const { startsAt, endsAt } = day.refusal.shift;
      return t('rota.addDays.reason.overlaps', {
        name,
        start: formatTime(startsAt, { timeZone }),
        end: formatTime(endsAt, { timeZone }),
      });
    }
    if (day.refusal?.kind === 'tooLong') {
      return t('rota.addDays.reason.tooLong');
    }
    return day.refusal?.kind === 'badTimes' ? t('rota.addDays.reason.badTimes') : noCloseText(day);
  }

  function fromServer({ code, otherDepartmentShift }: RefusedShiftDay) {
    if (otherDepartmentShift) {
      return t('rota.addDays.reason.otherDepartment', {
        name,
        department: otherDepartmentShift.department,
        times: shiftTimes.times(otherDepartmentShift),
      });
    }
    if (code === 'shift_overlaps') {
      return t('rota.addDays.reason.overlapsNow', { name });
    }
    return code === 'shift_no_close' ? t('rota.addDays.reason.noClose') : t('rota.addDays.reason.badTimes');
  }

  return { predicted, fromServer };
}
