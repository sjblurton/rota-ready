import { closeRunPastIn, formatDate, formatLocalDate, formatTime, localDateOf } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useDurationText } from '@/features/rota/hooks/duration-text/duration-text';
import { useIsDepartmentNamed } from '@/features/rota/hooks/use-is-department-named/use-is-department-named';
import { useUnavailableClashText } from '@/features/rota/components/rota-page/unavailable-clash-text/unavailable-clash-text';
import { rotaRowNameId, shiftButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import type { WarningLine } from './warning-line';

type ShiftLineText = { kind: string; title: string; text: string; textWithoutName: string };

export function useOtherWarningLines(rotaRef: RotaRef): WarningLine[] {
  const { t, i18n } = useTranslation();
  const isPhone = usePhoneLayout();
  const {
    maximumHoursWarnings,
    unavailableWarnings,
    shifts,
    closedDates,
    closes,
    specialDays,
    knownStaffMembers: staffMembers,
    staffMembersOnRota,
    staffMembersRemovedFromRota,
    timeZone,
  } = useRotaWeek(rotaRef);
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const isDepartmentNamed = useIsDepartmentNamed(rotaRef.venueId);
  const departmentName = isDepartmentNamed
    ? (departments.find(({ id }) => id === rotaRef.departmentId)?.name ?? '')
    : t('rota.departmentClosedWarning.theVenue');
  const onGrid = new Set([...staffMembersOnRota, ...staffMembersRemovedFromRota].map(({ id }) => id));
  const shiftsOnGrid = shifts.filter(({ staffMemberId }) => onGrid.has(staffMemberId));
  const duration = useDurationText();
  const clashText = useUnavailableClashText();
  const shiftTimes = useShiftTimesFormat(timeZone);
  const departmentCloses = closes.find(({ departmentId }) => departmentId === rotaRef.departmentId);
  const nameOf = (staffMemberId: string) => staffMembers.find(({ id }) => id === staffMemberId)?.name ?? '';
  const rowOrder = (staffMemberId: string) => staffMembersOnRota.findIndex(({ id }) => id === staffMemberId);
  const personOf = (staffMemberId: string) => ({
    staffMemberId,
    staffMemberName: nameOf(staffMemberId),
    staffMemberRow: rowOrder(staffMemberId),
  });

  const maximumHours = maximumHoursWarnings
    .filter(({ staffMemberId }) => onGrid.has(staffMemberId))
    .map((warning) => ({
      key: `maximum-hours-${warning.staffMemberId}`,
      targetId: rotaRowNameId(warning.staffMemberId),
      order: [rowOrder(warning.staffMemberId), 0],
      ...personOf(warning.staffMemberId),
      title: t('rota.warningTitle.maximumHours', { name: nameOf(warning.staffMemberId) }),
      text: t(isPhone ? 'rota.maximumHoursWarning.linePhone' : 'rota.maximumHoursWarning.line', {
        name: nameOf(warning.staffMemberId),
        worked: duration(warning.workedMinutes),
        maximum: duration(warning.maximumMinutes),
      }),
      textWithoutName: t(
        isPhone ? 'rota.maximumHoursWarning.linePhoneWithoutName' : 'rota.maximumHoursWarning.lineWithoutName',
        { worked: duration(warning.workedMinutes), maximum: duration(warning.maximumMinutes) },
      ),
    }));
  const shiftOn = (shift: (typeof shifts)[number]) => ({
    name: nameOf(shift.staffMemberId),
    day: formatDate(new Date(shift.startsAt), { timeZone }),
    times: shiftTimes.times(shift),
  });
  const unavailable = unavailableWarnings.flatMap((warning) => {
    const shift = shiftsOnGrid.find(({ id }) => id === warning.shiftId);
    if (!shift) {
      return [];
    }
    return [
      {
        key: `unavailable-${warning.shiftId}`,
        targetId: shiftButtonId(shift.id),
        order: [rowOrder(shift.staffMemberId), new Date(shift.startsAt).getTime()],
        ...personOf(shift.staffMemberId),
        title: t('rota.warningTitle.unavailable', {
          name: nameOf(shift.staffMemberId),
          day: new Intl.ListFormat(i18n.language).format(warning.clashes.map(({ date }) => formatLocalDate(date))),
        }),
        text: t('rota.unavailableWarning.shift', {
          name: nameOf(shift.staffMemberId),
          when: clashText(warning.clashes),
        }),
        textWithoutName: t('rota.unavailableWarning.shiftWithoutName', { when: clashText(warning.clashes) }),
      },
    ];
  });
  const shiftLine = (shift: (typeof shifts)[number], { kind, ...texts }: ShiftLineText) => ({
    key: `${kind}-${shift.id}`,
    targetId: shiftButtonId(shift.id),
    order: [rowOrder(shift.staffMemberId), new Date(shift.startsAt).getTime()],
    ...personOf(shift.staffMemberId),
    ...texts,
  });
  const closed = shiftsOnGrid
    .filter((shift) => closedDates.includes(localDateOf(new Date(shift.startsAt), timeZone)))
    .map((shift) =>
      shiftLine(shift, {
        kind: 'department-closed',
        title: t('rota.warningTitle.closedDay', shiftOn(shift)),
        text: t('rota.departmentClosedWarning.line', { ...shiftOn(shift), department: departmentName }),
        textWithoutName: t('rota.departmentClosedWarning.lineWithoutName', {
          ...shiftOn(shift),
          department: departmentName,
        }),
      }),
    );
  const noCloseTime = shiftsOnGrid
    .filter((shift) => shift.noCloseTime)
    .map((shift) =>
      shiftLine(shift, {
        kind: 'no-close-time',
        title: t('rota.warningTitle.noCloseTime', shiftOn(shift)),
        text: t('rota.noCloseTimeWarning.line', shiftOn(shift)),
        textWithoutName: t('rota.noCloseTimeWarning.lineWithoutName', shiftOn(shift)),
      }),
    );
  const notFollowingClose = shiftsOnGrid
    .filter((shift) => shift.notFollowingClose)
    .map((shift) =>
      shiftLine(shift, {
        kind: 'not-following-close',
        title: t('rota.warningTitle.notFollowingClose', shiftOn(shift)),
        text: t('rota.notFollowingCloseWarning.line', shiftOn(shift)),
        textWithoutName: t('rota.notFollowingCloseWarning.lineWithoutName', shiftOn(shift)),
      }),
    );
  const changedHoursDates = new Set(
    specialDays.filter(({ changedPeriods }) => changedPeriods.length > 0).map(({ date }) => date),
  );
  const pastClose = shiftsOnGrid
    .filter((shift) => changedHoursDates.has(localDateOf(new Date(shift.startsAt), timeZone)))
    .flatMap((shift) => {
      const times = {
        startsAt: new Date(shift.startsAt),
        endsAt: new Date(shift.endsAt),
        untilClose: shift.untilClose,
      };
      const closesAt = departmentCloses && closeRunPastIn(times, { ...departmentCloses, timeZone });
      if (!closesAt) {
        return [];
      }
      const values = { ...shiftOn(shift), department: departmentName, closesAt: formatTime(closesAt, { timeZone }) };
      return [
        shiftLine(shift, {
          kind: 'past-close',
          title: t('rota.warningTitle.pastClose', shiftOn(shift)),
          text: t('rota.pastCloseWarning.line', values),
          textWithoutName: t('rota.pastCloseWarning.lineWithoutName', values),
        }),
      ];
    });
  return [...maximumHours, ...unavailable, ...closed, ...noCloseTime, ...notFollowingClose, ...pastClose]
    .toSorted((a, b) => (a.order[0] ?? 0) - (b.order[0] ?? 0) || (a.order[1] ?? 0) - (b.order[1] ?? 0))
    .map(({ order: _order, ...line }) => line);
}
