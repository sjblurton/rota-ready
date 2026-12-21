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
import type { DayOfStaffMember } from '../taken-times/taken-times';

type UseDayOfStaffMemberArguments = { rotaRef: RotaRef; ignoredShiftId: string | undefined };

export function useDayOfStaffMember({
  rotaRef,
  ignoredShiftId,
}: UseDayOfStaffMemberArguments): DayOfStaffMember | null {
  const { control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const [date, staffMemberId] = useWatch({ control, name: ['date', 'staffMemberId'] });
  const { shifts, unavailable, timeZone } = useRotaWeek(rotaRef);
  const isFirstDayOfWeek = date === rotaRef.weekStart;
  const { data: lastWeek } = useQuery({
    ...rotaQuery({ ...rotaRef, weekStart: addDays(rotaRef.weekStart, -7) }),
    enabled: isFirstDayOfWeek,
    retry: retryUnlessNotFound,
  });
  if (!staffMemberId || !isLocalDate(date)) {
    return null;
  }
  const ofStaffMember = unavailableOfStaffMember(staffMemberId, unavailable);
  const unavailableToday = unavailableOn(date, ofStaffMember);
  const unavailableNextDay = unavailableOn(addDays(date, 1), ofStaffMember);
  const partTimes = unavailableToday?.allDay ? [] : (unavailableToday?.everyWeek ?? []);
  const nextDayTimes = unavailableNextDay?.allDay
    ? [{ startsAt: null, endsAt: null }]
    : (unavailableNextDay?.everyWeek ?? []);
  const overnightFromLastWeek = isFirstDayOfWeek ? (lastWeek?.shifts ?? []) : [];
  return {
    date,
    timeZone,
    shifts: [...overnightFromLastWeek, ...shifts]
      .filter(({ id, staffMemberId: owner }) => owner === staffMemberId && id !== ignoredShiftId)
      .map(({ startsAt, endsAt }) => ({ startsAt: new Date(startsAt), endsAt: new Date(endsAt) })),
    unavailableTimes: partTimes.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
    nextDayUnavailableTimes: nextDayTimes.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
  };
}
