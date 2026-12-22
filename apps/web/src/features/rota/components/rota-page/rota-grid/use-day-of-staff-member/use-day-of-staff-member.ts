import {
  addDays,
  isLocalDate,
  unavailableOfStaffMember,
  unavailableOn,
  type shiftFormSchema,
} from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { useFormContext, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { retryUnlessNotFound } from '@/lib/api/api';
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { DayOfStaffMember } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';

type UseDayOfStaffMemberArguments = { rotaRef: RotaRef; ignoredShiftId: string | undefined };

type DayArguments = { date: string; staffMemberId: string };

function pickTimes({ startsAt, endsAt }: { startsAt: string | null; endsAt: string | null }) {
  return { startsAt, endsAt };
}

export function useDayOfStaffMemberFor({
  rotaRef,
  ignoredShiftId,
}: UseDayOfStaffMemberArguments): (day: DayArguments) => DayOfStaffMember | null {
  const { shifts, unavailable, timeZone } = useRotaWeek(rotaRef);
  const { data: lastWeek } = useQuery({
    ...rotaQuery({ ...rotaRef, weekStart: addDays(rotaRef.weekStart, -7) }),
    retry: retryUnlessNotFound,
  });
  const { data: nextWeek } = useQuery({
    ...rotaQuery({ ...rotaRef, weekStart: addDays(rotaRef.weekStart, 7) }),
    retry: retryUnlessNotFound,
  });
  return ({ date, staffMemberId }) => {
    if (!staffMemberId || !isLocalDate(date)) {
      return null;
    }
    const ofStaffMember = unavailableOfStaffMember(staffMemberId, {
      dates: [...unavailable.dates, ...(nextWeek?.unavailable.dates ?? [])],
      everyWeek: unavailable.everyWeek,
    });
    const today = unavailableOn(date, ofStaffMember);
    const tomorrow = unavailableOn(addDays(date, 1), ofStaffMember);
    const timesOf = (day: typeof today) => (day?.allDay ? [{ startsAt: null, endsAt: null }] : (day?.everyWeek ?? []));
    return {
      date,
      timeZone,
      shifts: [...(lastWeek?.shifts ?? []), ...shifts, ...(nextWeek?.shifts ?? [])]
        .filter(({ id, staffMemberId: owner }) => owner === staffMemberId && id !== ignoredShiftId)
        .map(({ startsAt, endsAt }) => ({ startsAt: new Date(startsAt), endsAt: new Date(endsAt) })),
      unavailableTimes: timesOf(today).map(pickTimes),
      nextDayUnavailableTimes: timesOf(tomorrow).map(pickTimes),
    };
  };
}

export function useDayOfStaffMember({ rotaRef, ignoredShiftId }: UseDayOfStaffMemberArguments) {
  const { control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const [date, staffMemberId] = useWatch({ control, name: ['date', 'staffMemberId'] });
  const dayFor = useDayOfStaffMemberFor({ rotaRef, ignoredShiftId });
  return dayFor({ date, staffMemberId });
}
