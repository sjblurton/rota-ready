import { type Shift } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useShiftSummary } from '@/features/rota/components/rota-page/rota-grid/use-shift-summary/use-shift-summary';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useSeenShift } from './use-seen-shift/use-seen-shift';
import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';
import {
  useFocusAfterClosing,
  type UseFocusAfterClosingArguments,
} from './use-focus-after-closing/use-focus-after-closing';

function useOpening(isOpenOnMount: boolean) {
  const [isOpen, setIsOpen] = useState(isOpenOnMount);
  const [opening, setOpening] = useState(0);
  const openForOwner = useRef(isOpenOnMount);
  const leaveGuard = useLeaveGuard({ onLeave: close });

  function close() {
    openForOwner.current = false;
    setIsOpen(false);
  }

  function changeOpen(isNextOpen: boolean) {
    if (!isNextOpen) {
      leaveGuard.requestLeave();
      return;
    }
    setOpening((previous) => previous + 1);
    openForOwner.current = true;
    setIsOpen(true);
  }

  function isOpenForOwner() {
    return openForOwner.current;
  }

  return { isOpen, opening, changeOpen, close, isOpenForOwner, leaveGuard };
}

function useCloseSentences({ noCloseTime, notFollowingClose }: Shift) {
  const { t } = useTranslation();
  return [
    ...(noCloseTime ? [{ id: 'no-close-time', text: t('rota.noCloseTime') }] : []),
    ...(notFollowingClose ? [{ id: 'not-following-close', text: t('rota.notFollowingClose') }] : []),
  ];
}

type UseSeenSummaryArguments = { rotaRef: RotaRef; shift: Shift; opening: number };

function useSeenSummary({ rotaRef, shift, opening }: UseSeenSummaryArguments) {
  const { seen, takeTheirs } = useSeenShift(shift, opening);
  const { timeZone } = useRotaWeek(rotaRef);
  const shiftTimes = useShiftTimesFormat(timeZone);
  const summary = useShiftSummary({ rotaRef, shift: seen, times: shiftTimes.times(seen) });
  return { seen, takeTheirs, summary };
}

type UseEditShiftDialogArguments = UseFocusAfterClosingArguments & { isOpenOnMount: boolean };

export function useEditShiftDialog({ isOpenOnMount, ...closing }: UseEditShiftDialogArguments) {
  const { rotaRef, shift } = closing;
  const opening = useOpening(isOpenOnMount);
  const focus = useFocusAfterClosing(closing);
  const seenSummary = useSeenSummary({ rotaRef, shift, opening: opening.opening });
  const { maximumHoursSentences } = useShiftWarnings(rotaRef, shift);
  const closeSentences = useCloseSentences(shift);
  return { ...opening, ...focus, ...seenSummary, maximumHoursSentences, closeSentences };
}
