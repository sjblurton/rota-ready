import { closedBy, formatLocalDate, weekdaySchema } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useUnavailableClashText } from '@/features/rota/components/rota-page/unavailable-clash-text/unavailable-clash-text';
import type { ShiftWarning } from '@/features/rota/components/rota-page/rota-grid/shift-warnings-line/shift-warnings-line';
import { useRefusedDayText } from '@/features/rota/components/rota-page/rota-grid/add-shift-form-dialog/add-shift-form/refused-day-text/refused-day-text';
import type { ShiftDay } from '@/features/rota/components/rota-page/rota-grid/add-shift-form-dialog/add-shift-form/shift-day-plan/shift-day-plan';

export type UseShiftDayNoticesArguments = {
  days: ShiftDay[];
  staffMemberName: string;
  departmentName: string | null;
  timeZone: string;
};

export function useShiftDayNotices({ days, staffMemberName, departmentName, timeZone }: UseShiftDayNoticesArguments) {
  const { t } = useTranslation();
  const reasons = useRefusedDayText({ staffMemberName, departmentName, timeZone });
  const clashText = useUnavailableClashText();
  const picked = days.filter((day) => day.isPicked);

  function warningsOf({ date, closedDay, hasStarted, clashes }: ShiftDay) {
    const day = formatLocalDate(date);
    const warnings: ShiftWarning[] = [];
    if (hasStarted) {
      warnings.push({
        title: t('rota.shiftWarningTitle.startedOn', { day }),
        text: t('rota.addDays.started', { day }),
      });
    }
    if (closedDay?.closedBy === closedBy.usualWeek) {
      const weekdays = t(`rota.shiftNotice.weekdays.${weekdaySchema.parse(closedDay.weekday)}`);
      warnings.push(
        departmentName === null
          ? {
              title: t('rota.shiftWarningTitle.closedUsualWeek', { weekdays }),
              text: t('rota.shiftNotice.closedUsualWeek', { weekdays }),
            }
          : {
              title: t('rota.shiftWarningTitle.departmentClosedUsualWeek', { weekdays, department: departmentName }),
              text: t('rota.shiftNotice.departmentClosedUsualWeek', { weekdays, department: departmentName }),
            },
      );
    }
    if (closedDay?.closedBy === closedBy.specialDay) {
      warnings.push({
        title: t('rota.shiftWarningTitle.closedSpecialDayOn', { day }),
        text: t('rota.addDays.closedSpecialDay', { day }),
      });
    }
    if (clashes.length > 0) {
      warnings.push({
        title: t('rota.shiftWarningTitle.unavailable', { days: day }),
        text: t('rota.shiftNotice.unavailable', { name: staffMemberName, when: clashText(clashes) }),
      });
    }
    return warnings;
  }

  const refused = picked
    .filter((day) => day.refusal)
    .map((day) => ({
      title: t('rota.shiftWarningTitle.wontBeAdded', { day: formatLocalDate(day.date) }),
      text: t('rota.addDays.wontBeAdded', { day: formatLocalDate(day.date), reason: reasons.predicted(day) }),
    }));
  const warnings = picked.filter((day) => !day.refusal).flatMap(warningsOf);
  return [...new Map([...refused, ...warnings].map((warning) => [warning.text, warning])).values()];
}
