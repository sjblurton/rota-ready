import { formatLocalDate, weekdaySchema, type shiftFormSchema } from '@rota-ready/shared';
import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useUnavailableClashText } from '@/features/rota/components/rota-page/unavailable-clash-text/unavailable-clash-text';
import { shiftNoticesOf } from './shift-notices-of/shift-notices-of';
import type { ShiftWarning } from '@/features/rota/components/rota-page/rota-grid/shift-warnings-line/shift-warnings-line';
import { useUnavailableClashesOfShift } from '@/features/rota/components/rota-page/rota-grid/use-unavailable-clashes-of-shift/use-unavailable-clashes-of-shift';

export function useShiftNotices(rotaRef: RotaRef, closeOfShiftDepartment: CloseOfShiftDepartment): ShiftWarning[] {
  const { t, i18n } = useTranslation();
  const clashText = useUnavailableClashText();
  const [openedAt] = useState(() => new Date());
  const { staffMembers } = useRotaWeek(rotaRef);
  const { control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const [date, startTime, endTime, untilClose, staffMemberId, roleId] = useWatch({
    control,
    name: ['date', 'startTime', 'endTime', 'untilClose', 'staffMemberId', 'roleId'],
  });
  const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });
  const unavailableClashes = useUnavailableClashesOfShift({
    rotaRef,
    staffMemberId,
    times: { date, startTime, endTime, untilClose },
    departmentClose,
  });
  const staffMemberName = staffMembers.find(({ id }) => id === staffMemberId)?.name;
  return shiftNoticesOf({
    date,
    startTime,
    departmentClose,
    openedAt,
    staffMemberName,
    unavailableClashes,
  }).map((notice) => {
    switch (notice.kind) {
      case 'closedUsualWeek': {
        const weekdays = t(`rota.shiftNotice.weekdays.${weekdaySchema.parse(notice.weekday)}`);
        const { department } = notice;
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
      case 'closedSpecialDay': {
        return {
          title: t('rota.shiftWarningTitle.closedSpecialDay'),
          text: t('rota.shiftNotice.closedSpecialDay'),
        };
      }
      case 'started': {
        return { title: t('rota.shiftWarningTitle.started'), text: t('rota.shiftNotice.started') };
      }
      case 'unavailable': {
        const days = new Intl.ListFormat(i18n.language).format(
          notice.clashes.map((clash) => formatLocalDate(clash.date)),
        );
        return {
          title: t('rota.shiftWarningTitle.unavailable', { days }),
          text: t('rota.shiftNotice.unavailable', { name: notice.name, when: clashText(notice.clashes) }),
        };
      }
    }
  });
}
