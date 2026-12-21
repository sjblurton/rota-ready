import { unavailableOn, unavailableOfStaffMember, isLocalDate, type shiftFormSchema } from '@rota-ready/shared';
import { useFormContext, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { DayOfStaffMember } from '../taken-times/taken-times';

type UseDayOfStaffMemberArguments = { rotaRef: RotaRef; ignoredShiftId: string | undefined };

export function useDayOfStaffMember({
  rotaRef,
  ignoredShiftId,
}: UseDayOfStaffMemberArguments): DayOfStaffMember | null {
  const { control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const [date, staffMemberId] = useWatch({ control, name: ['date', 'staffMemberId'] });
  const { shifts, unavailable, timeZone } = useRotaWeek(rotaRef);
  if (!staffMemberId || !isLocalDate(date)) {
    return null;
  }
  const unavailableToday = unavailableOn(date, unavailableOfStaffMember(staffMemberId, unavailable));
  const partTimes = unavailableToday?.allDay ? [] : (unavailableToday?.everyWeek ?? []);
  return {
    date,
    timeZone,
    shifts: shifts
      .filter(({ id, staffMemberId: owner }) => owner === staffMemberId && id !== ignoredShiftId)
      .map(({ startsAt, endsAt }) => ({ startsAt: new Date(startsAt), endsAt: new Date(endsAt) })),
    unavailableTimes: partTimes.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
  };
}
