import { useSuspenseQuery } from '@tanstack/react-query';
import { EllipsisIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { AddRowForm } from '@/features/rota/components/rota-page/add-row-form/add-row-form';
import { canDraftWithAi } from '@/features/rota/components/rota-page/can-draft-with-ai/can-draft-with-ai';
import { draftStatus } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { usePhoneDraft } from '@/features/rota/components/rota-page/use-phone-draft/use-phone-draft';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { Button } from '@/shadcn/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shadcn/components/ui/dropdown-menu';

interface RowDialogState {
  isOpen: boolean;
  session: number;
}

interface PhoneMoreMenuProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function PhoneMoreMenu({ rotaRef, weekStarted }: PhoneMoreMenuProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const { state: draftState, open: openDraft } = usePhoneDraft();
  const [rowDialog, setRowDialog] = useState<RowDialogState>({ isOpen: false, session: 0 });
  const moreButton = useRef<HTMLButtonElement>(null);
  const isWeekEmpty = rota.shifts.length === 0;
  const hasDraftToShow = draftState.status !== draftStatus.idle;
  const canStartDraft =
    !isWeekEmpty && canDraftWithAi({ weekStarted, planAllowsDraft: venue.canDraftRota, status: rota.status });
  const shouldOfferDraft = canStartDraft || hasDraftToShow;
  const { session } = rowDialog;

  const giveFocusBackToMore = (event: Event) => {
    event.preventDefault();
    moreButton.current?.focus();
  };
  const openAddRow = () => setRowDialog((current) => ({ isOpen: true, session: current.session + 1 }));
  const closeAddRow = () => setRowDialog((current) => ({ ...current, isOpen: false }));
  const closeAddRowOpenedAs = (closingSession: number) =>
    setRowDialog((current) => (current.session === closingSession ? { ...current, isOpen: false } : current));

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button ref={moreButton} variant="outline" size="lg" className="h-11 min-w-28 text-base">
            <EllipsisIcon aria-hidden="true" />
            {t('rota.phone.more')}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top" className="min-w-56" onCloseAutoFocus={giveFocusBackToMore}>
          {shouldOfferDraft && (
            <DropdownMenuItem className="min-h-11 text-base" onSelect={() => openDraft(moreButton.current)}>
              {t('rota.draft.button')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className="min-h-11 text-base" onSelect={openAddRow}>
            {t('rota.addRow.label')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <FormDialog
        open={rowDialog.isOpen}
        onOpenChange={(isOpen) => (isOpen ? openAddRow() : closeAddRow())}
        onCloseAutoFocus={giveFocusBackToMore}
        title={t('rota.addRow.label')}
        description={t('rota.phone.addRowDescription')}
      >
        <AddRowForm key={session} rotaRef={rotaRef} onAdded={() => closeAddRowOpenedAs(session)} />
      </FormDialog>
    </>
  );
}
