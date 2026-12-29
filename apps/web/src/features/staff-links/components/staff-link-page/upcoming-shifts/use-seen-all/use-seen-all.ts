import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  useIsAnsweringShift,
  useMarkShiftsSeen,
} from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { unseenShifts } from '../unseen-shifts/unseen-shifts';
import { countShiftsWithNewTimes } from './count-shifts-with-new-times/count-shifts-with-new-times';

type CountSeenArguments = { sent: StaffLinkShift[]; now: StaffLinkShift[] };

function countSentShiftsNowSeen({ sent, now }: CountSeenArguments) {
  return sent.filter(({ id }) => now.find((current) => current.id === id)?.response === shiftResponse.confirmed).length;
}

export type SeenAllOutcome = {
  answers: number;
  seenCount: number;
  newTimesCount: number;
  refreshed: boolean;
  dataUpdatedAt: number;
  answersShown: string;
};

type SeenResult = { seenShiftIds: string[]; refreshed: boolean };

type OutcomeOf = {
  previous: SeenAllOutcome | null;
  result: SeenResult;
  sent: StaffLinkShift[];
  now: StaffLinkShift[];
  dataUpdatedAt: number;
};

function answersOf(shifts: StaffLinkShift[]) {
  return JSON.stringify(shifts.map(({ id, response, coverRequest, started }) => [id, response, coverRequest, started]));
}

function outcomeOf({ previous, result, sent, now, dataUpdatedAt }: OutcomeOf): SeenAllOutcome {
  const { seenShiftIds, refreshed } = result;
  return {
    answers: (previous?.answers ?? 0) + 1,
    seenCount: refreshed ? countSentShiftsNowSeen({ sent, now }) : seenShiftIds.length,
    newTimesCount: refreshed ? countShiftsWithNewTimes({ sent, seenShiftIds, now }) : 0,
    refreshed,
    dataUpdatedAt,
    answersShown: answersOf(now),
  };
}

function useSeenOutcome(token: string) {
  const queryClient = useQueryClient();
  const { data, dataUpdatedAt } = useSuspenseQuery(staffLinkPageQuery(token));
  const [outcome, setOutcome] = useState<SeenAllOutcome | null>(null);

  function clearOutcome() {
    setOutcome(null);
  }

  function recordOutcome({ result, sent }: Omit<OutcomeOf, 'previous' | 'now' | 'dataUpdatedAt'>) {
    const queryKey = staffLinkPageQuery(token).queryKey;
    const now = queryClient.getQueryData(queryKey)?.shifts ?? [];
    const updatedAt = queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0;
    setOutcome((previous) => outcomeOf({ previous, result, sent, now, dataUpdatedAt: updatedAt }));
  }

  return {
    clearOutcome,
    recordOutcome,
    shownOutcome:
      outcome?.dataUpdatedAt === dataUpdatedAt && outcome.answersShown === answersOf(data.shifts) ? outcome : null,
  };
}

export function useSeenAll(token: string) {
  const markSeen = useMarkShiftsSeen(token);
  const isAnswering = useIsAnsweringShift(token);
  const { clearOutcome, recordOutcome, shownOutcome } = useSeenOutcome(token);
  const isBusy = markSeen.isPending || isAnswering;

  function seenAll(shifts: StaffLinkShift[]) {
    if (isBusy) {
      return;
    }
    clearOutcome();
    markSeen.mutate(unseenShifts(shifts), {
      onSuccess: (result, sent) => {
        recordOutcome({ result, sent });
      },
    });
  }

  return {
    seenAll,
    isBusy,
    isMarking: markSeen.isPending,
    outcome: shownOutcome,
  };
}
