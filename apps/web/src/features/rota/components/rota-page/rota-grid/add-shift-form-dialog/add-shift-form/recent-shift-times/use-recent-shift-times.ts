import type { RecentShiftTimes, shiftFormSchema } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import {
  recentShiftTimesQuery,
  type RecentShiftTimesRef,
} from '@/features/rota/queries/recent-shift-times-queries/recent-shift-times-queries';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useClearTakenTimes } from '@/features/rota/components/rota-page/rota-grid/use-clear-taken-times/use-clear-taken-times';
import {
  useIsAddingSeveralDays,
  usePickedDates,
} from '@/features/rota/components/rota-page/rota-grid/picked-days/picked-days';
import { useIsTakenQuickTime } from './use-is-taken-quick-time';
import { quickTimesOf, type QuickTime } from './quick-times-of/quick-times-of';

function useOpenedRecentShiftTimes(ref: RecentShiftTimesRef) {
  const { data, isPending, isFetching } = useQuery(recentShiftTimesQuery(ref));
  const [openedTimes, setOpenedTimes] = useState<Record<string, RecentShiftTimes>>({});
  const openedInDepartment = openedTimes[ref.departmentId];
  if (data && !isFetching && !openedInDepartment) {
    setOpenedTimes((previous) => ({ ...previous, [ref.departmentId]: data }));
  }
  return { recent: openedInDepartment ?? data, isPending };
}

export type UseRecentShiftTimesArguments = {
  rotaRef: RotaRef;
  staffMemberId: string;
  closeOfShiftDepartment: CloseOfShiftDepartment;
};

export function useRecentShiftTimes({ rotaRef, staffMemberId, closeOfShiftDepartment }: UseRecentShiftTimesArguments) {
  const { control, setValue, clearErrors } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const [date, startTime, endTime, untilClose, roleId] = useWatch({
    control,
    name: ['date', 'startTime', 'endTime', 'untilClose', 'roleId'],
  });
  const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });
  const { recent, isPending } = useOpenedRecentShiftTimes({
    venueId: rotaRef.venueId,
    departmentId: departmentClose.departmentId,
    staffMemberId,
  });
  const pickedDates = usePickedDates(date);
  const quick = recent && quickTimesOf({ recent, dates: pickedDates, departmentClose });
  const isTakenOnTheDay = useIsTakenQuickTime({ rotaRef, departmentClose });
  const isSeveralDays = useIsAddingSeveralDays();
  const isTaken = (time: QuickTime) => !isSeveralDays && isTakenOnTheDay(time);
  const clearTakenTimes = useClearTakenTimes({ rotaRef, ignoredShiftId: undefined, closeOfShiftDepartment });

  function isChosen(time: QuickTime) {
    const isFilledIn = startTime === time.startTime && untilClose === time.untilClose;
    return isFilledIn && (untilClose || endTime === time.endTime) && !isTaken(time);
  }

  function choose(time: QuickTime) {
    clearErrors('root');
    clearErrors(['startTime', 'endTime', 'untilClose']);
    setValue('startTime', time.startTime, { shouldDirty: true });
    setValue('endTime', time.untilClose ? '' : time.endTime, { shouldDirty: true });
    setValue('untilClose', time.untilClose, { shouldDirty: true });
    void clearTakenTimes();
  }

  return {
    isPending,
    isOwn: recent?.own ?? false,
    choices: quick ?? [],
    department: departmentClose.departmentNameIfSeveral,
    isTaken,
    isChosen,
    choose,
  };
}
