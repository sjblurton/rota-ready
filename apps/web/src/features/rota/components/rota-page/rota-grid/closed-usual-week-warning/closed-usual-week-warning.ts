import { weekdaySchema } from '@rota-ready/shared';
import type { TFunction } from 'i18next';
import type { ShiftWarning } from '@/features/rota/components/rota-page/rota-grid/shift-warnings-line/shift-warnings-line';

type ClosedUsualWeek = { weekday: unknown; department: string | null };

export function closedUsualWeekWarning(t: TFunction, { weekday, department }: ClosedUsualWeek): ShiftWarning {
  const weekdays = t(`rota.shiftNotice.weekdays.${weekdaySchema.parse(weekday)}`);
  if (department === null) {
    return {
      title: t('rota.shiftWarningTitle.closedUsualWeek', { weekdays }),
      text: t('rota.shiftNotice.closedUsualWeek', { weekdays }),
    };
  }
  return {
    title: t('rota.shiftWarningTitle.departmentClosedUsualWeek', { weekdays, department }),
    text: t('rota.shiftNotice.departmentClosedUsualWeek', { weekdays, department }),
  };
}
