import { formatDate, localDateOf } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useDurationText } from '@/features/rota/components/rota-page/duration-text/duration-text';
import { useUnavailableClashText } from '@/features/rota/components/rota-page/unavailable-clash-text/unavailable-clash-text';
import { rotaRowNameId, shiftButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import type { WarningLine } from './warning-line';

export function useOtherWarningLines(rotaRef: RotaRef): WarningLine[] {
  const { t } = useTranslation();
  const { maximumHoursWarnings, unavailableWarnings, shifts, closedDates, staffMembers, staffMembersOnRota, timeZone } =
    useRotaWeek(rotaRef);
  const duration = useDurationText();
  const clashText = useUnavailableClashText();
  const shiftTimes = useShiftTimesFormat(timeZone);
  const nameOf = (staffMemberId: string) => staffMembers.find(({ id }) => id === staffMemberId)?.name ?? '';
  const rowOrder = (staffMemberId: string) => staffMembersOnRota.findIndex(({ id }) => id === staffMemberId);

  const maximumHours = maximumHoursWarnings.map((warning) => ({
    key: `maximum-hours-${warning.staffMemberId}`,
    targetId: rotaRowNameId(warning.staffMemberId),
    order: [rowOrder(warning.staffMemberId), 0],
    text: t('rota.maximumHoursWarning.line', {
      name: nameOf(warning.staffMemberId),
      worked: duration(warning.workedMinutes),
      maximum: duration(warning.maximumMinutes),
    }),
  }));
  const unavailable = unavailableWarnings.flatMap((warning) => {
    const shift = shifts.find(({ id }) => id === warning.shiftId);
    if (!shift) return [];
    return [
      {
        key: `unavailable-${warning.shiftId}`,
        targetId: shiftButtonId(shift.id),
        order: [rowOrder(shift.staffMemberId), new Date(shift.startsAt).getTime()],
        text: t('rota.unavailableWarning.shift', {
          name: nameOf(shift.staffMemberId),
          when: clashText(warning.clashes),
        }),
      },
    ];
  });
  const venueClosed = shifts
    .filter((shift) => closedDates.includes(localDateOf(new Date(shift.startsAt), timeZone)))
    .map((shift) => ({
      key: `venue-closed-${shift.id}`,
      targetId: shiftButtonId(shift.id),
      order: [rowOrder(shift.staffMemberId), new Date(shift.startsAt).getTime()],
      text: t('rota.venueClosedWarning.line', {
        name: nameOf(shift.staffMemberId),
        day: formatDate(new Date(shift.startsAt), { timeZone }),
        times: shiftTimes.times(shift),
      }),
    }));
  return [...maximumHours, ...unavailable, ...venueClosed]
    .toSorted((a, b) => (a.order[0] ?? 0) - (b.order[0] ?? 0) || (a.order[1] ?? 0) - (b.order[1] ?? 0))
    .map(({ key, targetId, text }) => ({ key, targetId, text }));
}
