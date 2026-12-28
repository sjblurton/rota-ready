import { unavailableOfStaffMember, weekDays, type BusyTimes } from '@rota-ready/shared';
import { useQueries } from '@tanstack/react-query';
import { useState } from 'react';
import { busyTimesQuery } from '@/features/rota/components/rota-page/rota-grid/busy-times-queries/busy-times-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useDayOfStaffMemberFor } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';
import { useUnavailableOnRota } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { shiftDayOf, type ShiftDay, type ShiftDayTimes } from './shift-day-plan/shift-day-plan';

type UseShiftDayPlannerArguments = {
  rotaRef: RotaRef;
  staffMemberId: string;
  pickedDays: string[];
  closeOfShiftDepartment: CloseOfShiftDepartment;
};

type PlannedShift = ShiftDayTimes & { roleId: string };

export function useShiftDayPlanner({
  rotaRef,
  staffMemberId,
  pickedDays,
  closeOfShiftDepartment,
}: UseShiftDayPlannerArguments) {
  const [openedAt] = useState(() => new Date());
  const { unavailable, otherDepartmentShifts } = useRotaWeek(rotaRef);
  const dayFor = useDayOfStaffMemberFor({ rotaRef, ignoredShiftId: undefined });
  const unavailableOn = useUnavailableOnRota(rotaRef);
  const busyTimesOfPickedDays = useQueries({
    queries: pickedDays.map((date) => busyTimesQuery({ venueId: rotaRef.venueId, staffMemberId, date })),
  });
  const inOtherDepartments: BusyTimes = {
    shifts: otherDepartmentShifts
      .filter((shift) => shift.staffMemberId === staffMemberId)
      .map(({ startsAt, endsAt }, index) => ({ id: `other-department-${index}`, startsAt, endsAt })),
  };
  const ofStaffMember = unavailableOfStaffMember(staffMemberId, unavailable);

  return function planFor({ startTime, endTime, untilClose, roleId }: PlannedShift): ShiftDay[] {
    const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });

    function shiftDayOn(date: string) {
      const picked = pickedDays.indexOf(date);
      const busyTimes = busyTimesOfPickedDays[picked]?.data ?? inOtherDepartments;
      const day = dayFor({ date, staffMemberId, busyTimes });
      if (!day) {
        return [];
      }
      return shiftDayOf({
        day,
        isPicked: picked !== -1,
        startTime,
        endTime,
        untilClose,
        departmentClose,
        unavailable: ofStaffMember,
        unavailableDay: unavailableOn({ staffMemberId, localDate: date }),
        openedAt,
      });
    }

    return weekDays(rotaRef.weekStart).flatMap(shiftDayOn);
  };
}
