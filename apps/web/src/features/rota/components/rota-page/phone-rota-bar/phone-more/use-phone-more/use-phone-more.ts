import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { canCopyLastWeek } from '@/features/rota/components/rota-page/can-copy-last-week/can-copy-last-week';
import { useCopyLastWeek } from '@/features/rota/components/rota-page/copy-last-week-mutation/copy-last-week-mutation';
import { useCanDraftWithAi } from '@/features/rota/components/rota-page/use-can-draft-with-ai/use-can-draft-with-ai';
import { useRotaDraft } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useCanAddSomeone } from './use-can-add-someone/use-can-add-someone';

interface UsePhoneMoreArguments {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

interface RowDialogState {
  isOpen: boolean;
  session: number;
}

function useMoreScreen() {
  const [isMoreOpen, setIsOpen] = useState(false);
  const makingWayForDialog = useRef(false);

  function changeMoreOpen(isNextOpen: boolean) {
    makingWayForDialog.current = false;
    setIsOpen(isNextOpen);
  }
  function makeWayForDialog() {
    makingWayForDialog.current = true;
    setIsOpen(false);
  }
  function keepFocusInNextDialog(event: Event) {
    if (makingWayForDialog.current) {
      event.preventDefault();
    }
  }

  return { isMoreOpen, changeMoreOpen, makeWayForDialog, keepFocusInNextDialog };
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

export function usePhoneMore({ rotaRef, weekStarted }: UsePhoneMoreArguments) {
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const canCopy = canCopyLastWeek(rota);
  const canDraft = useCanDraftWithAi({ rotaRef, weekStarted });
  const canAdd = useCanAddSomeone(rotaRef);
  const { open: openDraft, moreButton } = useRotaDraft();
  const copyLastWeek = useCopyLastWeek(rotaRef);
  const { makeWayForDialog, ...moreScreen } = useMoreScreen();
  const { openAddRow, ...rowDialog } = useAddRowDialog();

  function copy() {
    moreScreen.changeMoreOpen(false);
    copyLastWeek.mutate();
  }
  function draft() {
    makeWayForDialog();
    openDraft(moreButton.current);
  }
  function addSomeone() {
    makeWayForDialog();
    openAddRow();
  }
  function giveFocusBackToMore(event: Event) {
    event.preventDefault();
    moreButton.current?.focus();
  }

  return {
    moreButton,
    canCopy,
    canDraft,
    canAdd,
    hasActions: canCopy || canDraft || canAdd,
    isCopying: copyLastWeek.isPending,
    copy,
    draft,
    addSomeone,
    giveFocusBackToMore,
    ...moreScreen,
    ...rowDialog,
  };
}
