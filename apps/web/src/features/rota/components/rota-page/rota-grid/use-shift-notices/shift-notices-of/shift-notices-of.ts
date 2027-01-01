import { closedBy, closedDayIn, hasShiftStarted, isLocalDate, type UnavailableClash } from '@rota-ready/shared';
import type { ShiftDepartmentClose } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';

export type ShiftNotice =
  | { kind: 'closedUsualWeek'; weekday: number; department: string | null }
  | { kind: 'closedSpecialDay' }
  | { kind: 'started' }
  | { kind: 'unavailable'; name: string; clashes: UnavailableClash[] };

interface ShiftNoticesInput {
  date: string;
  startTime: string;
  departmentClose: ShiftDepartmentClose;
  openedAt: Date;
  staffMemberName: string | undefined;
  unavailableClashes: UnavailableClash[];
}

export function shiftNoticesOf({
  date,
  startTime,
  departmentClose,
  openedAt,
  staffMemberName,
  unavailableClashes,
}: ShiftNoticesInput): ShiftNotice[] {
  const closedDay = isLocalDate(date) ? closedDayIn(date, departmentClose) : null;
  const notices: (ShiftNotice | false)[] = [
    closedDay?.closedBy === closedBy.usualWeek && {
      kind: 'closedUsualWeek',
      weekday: closedDay.weekday,
      department: departmentClose.departmentNameIfSeveral,
    },
    closedDay?.closedBy === closedBy.specialDay && { kind: 'closedSpecialDay' },
    hasShiftStarted({ date, startTime }, departmentClose.timeZone, openedAt) && { kind: 'started' },
    unavailableClashes.length > 0 &&
      !!staffMemberName && { kind: 'unavailable', name: staffMemberName, clashes: unavailableClashes },
  ];
  return notices.filter((notice) => notice !== false);
}
