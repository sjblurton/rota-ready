import { WEEKLY_REST_HOURS, formatDate, otherShiftComes, restRule } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useDurationText } from '@/features/rota/hooks/duration-text/duration-text';
import { rotaRowNameId, shiftButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';

import type { WarningLine } from './warning-line';

type ShiftOnArguments = { startsAt: string; endsAt: string; untilClose: boolean; department: string | null };

export function useRestWarningLines(rotaRef: RotaRef): WarningLine[] {
  const { t } = useTranslation();
  const {
    restWarnings,
    shifts,
    knownStaffMembers: staffMembers,
    staffMembersOnRota,
    staffMembersRemovedFromRota,
    timeZone,
  } = useRotaWeek(rotaRef);
  const onGrid = new Set([...staffMembersOnRota, ...staffMembersRemovedFromRota].map(({ id }) => id));
  const restDuration = useDurationText();
  const shiftTimes = useShiftTimesFormat(timeZone);
  const nameOf = (staffMemberId: string) => staffMembers.find(({ id }) => id === staffMemberId)?.name ?? '';
  const rowOrder = (staffMemberId: string) => staffMembersOnRota.findIndex(({ id }) => id === staffMemberId);
  const personOf = (staffMemberId: string) => ({
    staffMemberId,
    staffMemberName: nameOf(staffMemberId),
    staffMemberRow: rowOrder(staffMemberId),
  });
  const shiftOn = (shift: ShiftOnArguments) => {
    const values = { day: formatDate(new Date(shift.startsAt), { timeZone }), times: shiftTimes.times(shift) };
    return shift.department === null
      ? t('rota.restWarning.lineShift', values)
      : t('rota.restWarning.lineShiftInDepartment', { ...values, department: shift.department });
  };
  const lines = restWarnings.flatMap((warning) => {
    if (warning.rule === restRule.weekly_rest && !onGrid.has(warning.staffMemberId)) {
      return [];
    }
    if (warning.rule === restRule.weekly_rest) {
      return [
        {
          key: `${warning.rule}-${warning.staffMemberId}`,
          targetId: rotaRowNameId(warning.staffMemberId),
          order: [rowOrder(warning.staffMemberId), 0] as const,
          ...personOf(warning.staffMemberId),
          title: t('rota.warningTitle.weeklyRest', { name: nameOf(warning.staffMemberId) }),
          text: t('rota.restWarning.lineWeekly', {
            name: nameOf(warning.staffMemberId),
            rest: restDuration(warning.longestRestMinutes),
            weeklyRestHours: WEEKLY_REST_HOURS,
          }),
          textWithoutName: t('rota.restWarning.lineWeeklyWithoutName', {
            rest: restDuration(warning.longestRestMinutes),
            weeklyRestHours: WEEKLY_REST_HOURS,
          }),
        },
      ];
    }
    const shift = shifts.find(({ id }) => id === warning.shiftId);
    if (!shift || !onGrid.has(shift.staffMemberId)) {
      return [];
    }
    const warned = shiftOn({ ...shift, department: null });
    const other = shiftOn(warning.otherShift);
    const isBefore = warning.otherShiftComes === otherShiftComes.before;
    const between = {
      rest: restDuration(warning.restMinutes),
      earlier: isBefore ? other : warned,
      later: isBefore ? warned : other,
    };
    return [
      {
        key: `${warning.rule}-${warning.shiftId}-${warning.otherShiftComes}`,
        targetId: shiftButtonId(warning.shiftId),
        order: [rowOrder(shift.staffMemberId), new Date(shift.startsAt).getTime()] as const,
        ...personOf(shift.staffMemberId),
        title: t('rota.warningTitle.dailyRest', {
          name: nameOf(shift.staffMemberId),
          day: formatDate(new Date(shift.startsAt), { timeZone }),
        }),
        text: t('rota.restWarning.lineDaily', { name: nameOf(shift.staffMemberId), ...between }),
        textWithoutName: t('rota.restWarning.lineDailyWithoutName', between),
      },
    ];
  });
  return lines
    .toSorted((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1])
    .map(({ order: _order, ...line }) => line);
}
