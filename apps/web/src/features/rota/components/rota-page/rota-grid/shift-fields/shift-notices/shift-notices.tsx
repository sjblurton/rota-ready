import {
  closedBy,
  closedDayIn,
  hasShiftStarted,
  isLocalDate,
  weekdaySchema,
  type shiftFormSchema,
} from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useUnavailableClashText } from '@/features/rota/components/rota-page/rota-grid/unavailable-clash-text/unavailable-clash-text';
import { useUnavailableClashesOfShift } from './use-unavailable-clashes-of-shift';

export function ShiftNotices({
  rotaRef,
  closeOfShiftDepartment,
}: {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
}) {
  const { t } = useTranslation();
  const clashText = useUnavailableClashText();
  const [openedAt] = useState(() => new Date());
  const { staffMembers } = useRotaWeek(rotaRef);
  const { control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const [date, startTime, endTime, untilClose, staffMemberId, roleId] = useWatch({
    control,
    name: ['date', 'startTime', 'endTime', 'untilClose', 'staffMemberId', 'roleId'],
  });
  const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });
  const unavailableClashes = useUnavailableClashesOfShift(
    rotaRef,
    staffMemberId,
    { date, startTime, endTime, untilClose },
    departmentClose,
  );
  const staffMemberName = staffMembers.find(({ id }) => id === staffMemberId)?.name;
  const usualWeekClosedNotice = (weekdays: string, department: string | null) =>
    department === null
      ? t('rota.shiftNotice.closedUsualWeek', { weekdays })
      : t('rota.shiftNotice.departmentClosedUsualWeek', { weekdays, department });
  const closedDay = isLocalDate(date) ? closedDayIn(date, departmentClose) : null;
  const started = hasShiftStarted({ date, startTime }, departmentClose.timeZone, openedAt);
  const notices = [
    closedDay?.closedBy === closedBy.usualWeek &&
      usualWeekClosedNotice(
        t(`rota.shiftNotice.weekdays.${weekdaySchema.parse(closedDay.weekday)}`),
        departmentClose.departmentNameIfSeveral,
      ),
    closedDay?.closedBy === closedBy.specialDay && t('rota.shiftNotice.closedSpecialDay'),
    started && t('rota.shiftNotice.started'),
    unavailableClashes.length > 0 &&
      !!staffMemberName &&
      t('rota.shiftNotice.unavailable', { name: staffMemberName, when: clashText(unavailableClashes) }),
  ].filter((notice) => notice !== false);
  if (notices.length === 0) return null;

  return (
    <ul className="flex flex-col gap-2 sm:col-span-2">
      {notices.map((notice) => (
        <li
          key={notice}
          className="flex items-start gap-2 rounded-md border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground"
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {notice}
        </li>
      ))}
    </ul>
  );
}
