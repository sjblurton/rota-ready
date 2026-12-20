import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  useConfirmShownShifts,
  useIsAnsweringShift,
} from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { shiftsToConfirm } from '../shifts-to-confirm/shifts-to-confirm';

function sameTimes(a: StaffLinkShift, b: StaffLinkShift) {
  return a.startsAt === b.startsAt && a.endsAt === b.endsAt && a.untilClose === b.untilClose;
}

type CountConfirmedArgs = { sent: StaffLinkShift[]; now: StaffLinkShift[] };

function countSentShiftsNowConfirmed({ sent, now }: CountConfirmedArgs) {
  return sent.filter(({ id }) => now.find((current) => current.id === id)?.response === shiftResponse.confirmed).length;
}

type CountShiftsWithNewTimesArgs = { sent: StaffLinkShift[]; confirmedShiftIds: string[]; now: StaffLinkShift[] };

function countShiftsWithNewTimes({ sent, confirmedShiftIds, now }: CountShiftsWithNewTimesArgs) {
  return sent.filter((shift) => {
    const current = now.find(({ id }) => id === shift.id);
    return !confirmedShiftIds.includes(shift.id) && current && !sameTimes(shift, current);
  }).length;
}

export type ConfirmAllOutcome = {
  answers: number;
  weekStart: string;
  confirmedCount: number;
  newTimesCount: number;
  refreshed: boolean;
  dataUpdatedAt: number;
};

type ConfirmWeekArgs = { weekStart: string; weekShifts: StaffLinkShift[] };

export function useConfirmWeeks(token: string) {
  const queryClient = useQueryClient();
  const confirmShifts = useConfirmShownShifts(token);
  const isAnswering = useIsAnsweringShift(token);
  const { dataUpdatedAt } = useSuspenseQuery(staffLinkPageQuery(token));
  const [outcome, setOutcome] = useState<ConfirmAllOutcome | null>(null);
  const isBusy = confirmShifts.isPending || isAnswering;

  function confirmWeek({ weekStart, weekShifts }: ConfirmWeekArgs) {
    if (isBusy) return;
    setOutcome(null);
    confirmShifts.mutate(shiftsToConfirm(weekShifts), {
      onSuccess: ({ confirmedShiftIds, refreshed }, sent) => {
        const now = queryClient.getQueryData(staffLinkPageQuery(token).queryKey)?.shifts ?? [];
        setOutcome((previous) => ({
          answers: (previous?.answers ?? 0) + 1,
          weekStart,
          confirmedCount: refreshed ? countSentShiftsNowConfirmed({ sent, now }) : confirmedShiftIds.length,
          newTimesCount: refreshed ? countShiftsWithNewTimes({ sent, confirmedShiftIds, now }) : 0,
          refreshed,
          dataUpdatedAt: queryClient.getQueryState(staffLinkPageQuery(token).queryKey)?.dataUpdatedAt ?? 0,
        }));
      },
    });
  }

  const confirmingShiftIds = confirmShifts.isPending ? confirmShifts.variables.map(({ id }) => id) : [];

  return {
    confirmWeek,
    isBusy,
    isConfirming: confirmShifts.isPending,
    confirmingShiftIds,
    outcome: outcome?.dataUpdatedAt === dataUpdatedAt ? outcome : null,
  };
}
