import { shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { useState } from 'react';
import { useConfirmShownShifts } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';

const MINIMUM_SHIFTS_TO_CONFIRM_ALL = 2;

function shiftsToConfirm(shifts: StaffLinkShift[]) {
  return shifts.filter(({ response, started }) => response === shiftResponse.pending && !started);
}

type Outcome = { answers: number; confirmedCount: number };

function useOutcome() {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  return {
    outcome,
    record: (confirmedCount: number) =>
      setOutcome((previous) => ({ answers: (previous?.answers ?? 0) + 1, confirmedCount })),
  };
}

export function useConfirmWeekShifts(token: string, weekShifts: StaffLinkShift[]) {
  const confirmShifts = useConfirmShownShifts(token);
  const { outcome, record } = useOutcome();
  const toConfirm = shiftsToConfirm(weekShifts);

  return {
    count: toConfirm.length,
    canConfirmAll: toConfirm.length >= MINIMUM_SHIFTS_TO_CONFIRM_ALL,
    isPending: confirmShifts.isPending,
    outcome,
    confirmAll: () =>
      confirmShifts.mutate(toConfirm, { onSuccess: ({ confirmedShiftIds }) => record(confirmedShiftIds.length) }),
  };
}
