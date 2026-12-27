import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { canCopyLastWeek } from '@/features/rota/components/rota-page/can-copy-last-week/can-copy-last-week';
import { useCopyLastWeek } from '@/features/rota/components/rota-page/copy-last-week-mutation/copy-last-week-mutation';
import { useCanDraftWithAi } from '@/features/rota/components/rota-page/use-can-draft-with-ai/use-can-draft-with-ai';
import { useRotaDraft } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';
import { rotaRowNameId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { useDiscardChanges } from '@/features/rota/components/rota-page/use-discard-changes/use-discard-changes';
import {
  rotaQuery,
  useHasUnsentChanges,
  useRotaWeek,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { useCanAddSomeone } from './use-can-add-someone/use-can-add-someone';

interface UsePhoneMoreArguments {
  rotaRef: RotaRef;
  weekStarted: boolean;
  dates: string;
}

interface RowDialogState {
  isOpen: boolean;
  session: number;
}

type FocusAfterMore = 'more' | 'next-dialog' | 'rota';

function useMoreScreen(focusRota: () => void) {
  const [isMoreOpen, setIsOpen] = useState(false);
  const focusAfterMore = useRef<FocusAfterMore>('more');

  function changeMoreOpen(isNextOpen: boolean) {
    focusAfterMore.current = 'more';
    setIsOpen(isNextOpen);
  }
  function closeMoreThenFocus(next: FocusAfterMore) {
    focusAfterMore.current = next;
    setIsOpen(false);
  }
  function moveFocusAfterMore(event: Event) {
    if (focusAfterMore.current === 'more') {
      return;
    }
    event.preventDefault();
    if (focusAfterMore.current === 'rota') {
      focusRota();
    }
  }

  return { isMoreOpen, changeMoreOpen, closeMoreThenFocus, moveFocusAfterMore };
}

function useFocusRota(rotaRef: RotaRef) {
  const { rows } = useRotaWeek(rotaRef);
  const focusTargets = useRotaFocusTargets();
  return () => {
    const [firstRow] = rows;
    if (firstRow) {
      focusTargets.find(rotaRowNameId(firstRow.id))?.closest('table')?.focus();
    }
  };
}

function useAddRowDialog() {
  const [{ isOpen, session }, setRowDialog] = useState<RowDialogState>({ isOpen: false, session: 0 });

  const openAddRow = () => setRowDialog((current) => ({ isOpen: true, session: current.session + 1 }));
  const closeAddRow = () => setRowDialog((current) => ({ ...current, isOpen: false }));
  const closeAddRowOpenedAs = (closingSession: number) =>
    setRowDialog((current) => (current.session === closingSession ? { ...current, isOpen: false } : current));

  return {
    isAddRowOpen: isOpen,
    addRowSession: session,
    openAddRow,
    changeAddRowOpen: (isNextOpen: boolean) => (isNextOpen ? openAddRow() : closeAddRow()),
    closeAddRowOpenedAs,
  };
}

export function usePhoneMore({ rotaRef, weekStarted, dates }: UsePhoneMoreArguments) {
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const canCopy = canCopyLastWeek(rota);
  const canDraft = useCanDraftWithAi({ rotaRef, weekStarted });
  const canAdd = useCanAddSomeone(rotaRef);
  const canDiscard = useHasUnsentChanges(rotaRef);
  const discardChanges = useDiscardChanges(rotaRef);
  const { open: openDraft, moreButton } = useRotaDraft();
  const copyLastWeek = useCopyLastWeek(rotaRef);
  const focusRota = useFocusRota(rotaRef);
  const { closeMoreThenFocus, ...moreScreen } = useMoreScreen(focusRota);
  const { openAddRow, ...rowDialog } = useAddRowDialog();

  function copy(button: HTMLButtonElement) {
    const willMoreGo = !canDraft && !canAdd;
    closeMoreThenFocus(willMoreGo ? 'rota' : 'more');
    copyLastWeek.copy(button);
  }
  function draft() {
    closeMoreThenFocus('next-dialog');
    openDraft(moreButton.current);
  }
  function addSomeone() {
    closeMoreThenFocus('next-dialog');
    openAddRow();
  }
  function discard() {
    discardChanges.ask({
      phoneDates: dates,
      beforeAsking: () => closeMoreThenFocus('next-dialog'),
      focusAfter: () => moreButton.current,
    });
  }
  function giveFocusBackToMore(event: Event) {
    event.preventDefault();
    if (moreButton.current) {
      moreButton.current.focus();
      return;
    }
    focusRota();
  }

  return {
    moreButton,
    canCopy,
    canDraft,
    canAdd,
    canDiscard,
    hasActions: canCopy || canDraft || canAdd || canDiscard,
    isAskingToDiscard: discardChanges.isAsking,
    discard,
    isCopying: copyLastWeek.isPending,
    copy,
    draft,
    addSomeone,
    giveFocusBackToMore,
    ...moreScreen,
    ...rowDialog,
  };
}
