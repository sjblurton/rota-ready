import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useConfirmShownShifts } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';

const MINIMUM_SHIFTS_TO_CONFIRM_ALL = 2;

function shiftsToConfirm(shifts: StaffLinkShift[]) {
  return shifts.filter(({ response, started }) => response === shiftResponse.pending && !started);
}

function sameTimes(a: StaffLinkShift, b: StaffLinkShift) {
  return a.startsAt === b.startsAt && a.endsAt === b.endsAt && a.untilClose === b.untilClose;
}

type CountShiftsWithNewTimesArgs = { sent: StaffLinkShift[]; confirmedShiftIds: string[]; now: StaffLinkShift[] };

function countShiftsWithNewTimes({ sent, confirmedShiftIds, now }: CountShiftsWithNewTimesArgs) {
  return sent.filter((shift) => {
    const current = now.find(({ id }) => id === shift.id);
    return !confirmedShiftIds.includes(shift.id) && current && !sameTimes(shift, current);
  }).length;
}

type Outcome = { answers: number; confirmedCount: number; newTimesCount: number; refreshed: boolean };

function useOutcome() {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  return {
    outcome,
    record: (next: Omit<Outcome, 'answers'>) =>
      setOutcome((previous) => ({ answers: (previous?.answers ?? 0) + 1, ...next })),
  };
}

export function useConfirmWeekShifts(token: string, weekShifts: StaffLinkShift[]) {
  const queryClient = useQueryClient();
  const confirmShifts = useConfirmShownShifts(token);
  const { outcome, record } = useOutcome();
  const toConfirm = shiftsToConfirm(weekShifts);

  function confirmAll() {
    if (confirmShifts.isPending) return;
    confirmShifts.mutate(toConfirm, {
      onSuccess: ({ confirmedShiftIds, refreshed }, sent) => {
        const now = queryClient.getQueryData(staffLinkPageQuery(token).queryKey)?.shifts ?? [];
        record({
          confirmedCount: confirmedShiftIds.length,
          newTimesCount: refreshed ? countShiftsWithNewTimes({ sent, confirmedShiftIds, now }) : 0,
          refreshed,
        });
      },
    });
  }

  return {
    count: toConfirm.length,
    canConfirmAll: toConfirm.length >= MINIMUM_SHIFTS_TO_CONFIRM_ALL,
    isPending: confirmShifts.isPending,
    outcome,
    confirmAll,
  };
}
