import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { canDraftWithAi } from '@/features/rota/components/rota-page/can-draft-with-ai/can-draft-with-ai';
import { draftStatus } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { useRotaDraft } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

interface UsePhoneMoreMenuArguments {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

interface RowDialogState {
  isOpen: boolean;
  session: number;
}

function useDraftOffer({ rotaRef, weekStarted }: UsePhoneMoreMenuArguments) {
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const { controls, open: openDraft } = useRotaDraft();
  const isWeekEmpty = rota.shifts.length === 0;
  const hasDraftToShow = controls.state.status !== draftStatus.idle;
  const canDraft = canDraftWithAi({ weekStarted, planAllowsDraft: venue.canDraftRota, status: rota.status });
  return { shouldOfferDraft: canDraft && (!isWeekEmpty || hasDraftToShow), openDraft };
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

export function usePhoneMoreMenu({ rotaRef, weekStarted }: UsePhoneMoreMenuArguments) {
  const moreButton = useRef<HTMLButtonElement>(null);
  const { shouldOfferDraft, openDraft } = useDraftOffer({ rotaRef, weekStarted });
  const rowDialog = useAddRowDialog();

  const giveFocusBackToMore = (event: Event) => {
    event.preventDefault();
    moreButton.current?.focus();
  };
  const openDraftFromMore = () => openDraft(moreButton.current);

  return { moreButton, giveFocusBackToMore, shouldOfferDraft, openDraftFromMore, ...rowDialog };
}
