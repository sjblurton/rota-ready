import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  useConfirmShownShifts,
  useIsAnsweringShift,
} from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { shiftsToConfirm } from '../shifts-to-confirm/shifts-to-confirm';
import { countShiftsWithNewTimes } from './count-shifts-with-new-times/count-shifts-with-new-times';

type CountConfirmedArguments = { sent: StaffLinkShift[]; now: StaffLinkShift[] };

function countSentShiftsNowConfirmed({ sent, now }: CountConfirmedArguments) {
  return sent.filter(({ id }) => now.find((current) => current.id === id)?.response === shiftResponse.confirmed).length;
}

export type ConfirmAllOutcome = {
  answers: number;
  weekStart: string;
  confirmedCount: number;
  newTimesCount: number;
  refreshed: boolean;
  dataUpdatedAt: number;
};

type ConfirmWeekArguments = { weekStart: string; weekShifts: StaffLinkShift[] };

type ConfirmResult = { confirmedShiftIds: string[]; refreshed: boolean };

type OutcomeOf = {
  previous: ConfirmAllOutcome | null;
  weekStart: string;
  result: ConfirmResult;
  sent: StaffLinkShift[];
  now: StaffLinkShift[];
  dataUpdatedAt: number;
};

function outcomeOf({ previous, weekStart, result, sent, now, dataUpdatedAt }: OutcomeOf): ConfirmAllOutcome {
  const { confirmedShiftIds, refreshed } = result;
  return {
    answers: (previous?.answers ?? 0) + 1,
    weekStart,
    confirmedCount: refreshed ? countSentShiftsNowConfirmed({ sent, now }) : confirmedShiftIds.length,
    newTimesCount: refreshed ? countShiftsWithNewTimes({ sent, confirmedShiftIds, now }) : 0,
    refreshed,
    dataUpdatedAt,
  };
}

function useConfirmOutcome(token: string) {
  const queryClient = useQueryClient();
  const { dataUpdatedAt } = useSuspenseQuery(staffLinkPageQuery(token));
  const [outcome, setOutcome] = useState<ConfirmAllOutcome | null>(null);

  function clearOutcome() {
    setOutcome(null);
  }

  function recordOutcome({ weekStart, result, sent }: Omit<OutcomeOf, 'previous' | 'now' | 'dataUpdatedAt'>) {
    const queryKey = staffLinkPageQuery(token).queryKey;
    const now = queryClient.getQueryData(queryKey)?.shifts ?? [];
    const updatedAt = queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0;
    setOutcome((previous) => outcomeOf({ previous, weekStart, result, sent, now, dataUpdatedAt: updatedAt }));
  }

  return {
    clearOutcome,
    recordOutcome,
    shownOutcome: outcome?.dataUpdatedAt === dataUpdatedAt ? outcome : null,
  };
}

export function useConfirmWeeks(token: string) {
  const confirmShifts = useConfirmShownShifts(token);
  const isAnswering = useIsAnsweringShift(token);
  const { clearOutcome, recordOutcome, shownOutcome } = useConfirmOutcome(token);
  const isBusy = confirmShifts.isPending || isAnswering;

  function confirmWeek({ weekStart, weekShifts }: ConfirmWeekArguments) {
    if (isBusy) {
      return;
    }
    clearOutcome();
    confirmShifts.mutate(shiftsToConfirm(weekShifts), {
      onSuccess: (result, sent) => {
        recordOutcome({ weekStart, result, sent });
      },
    });
  }

  const confirmingShiftIds = confirmShifts.isPending ? confirmShifts.variables.map(({ id }) => id) : [];

  return {
    confirmWeek,
    isBusy,
    isConfirming: confirmShifts.isPending,
    confirmingShiftIds,
    outcome: shownOutcome,
  };
}
