import { useSuspenseQuery } from '@tanstack/react-query';
import { EllipsisIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { AddRowForm } from '@/features/rota/components/rota-page/add-row-form/add-row-form';
import { canDraftWithAi } from '@/features/rota/components/rota-page/can-draft-with-ai/can-draft-with-ai';
import { DraftWithAiPanel } from '@/features/rota/components/rota-page/draft-with-ai-panel/draft-with-ai-panel';
import { rotaQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { Button } from '@/shadcn/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shadcn/components/ui/dropdown-menu';

type MoreDialog = 'draft' | 'add-row';

interface PhoneMoreMenuProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function PhoneMoreMenu({ rotaRef, weekStarted }: PhoneMoreMenuProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const [openDialog, setOpenDialog] = useState<MoreDialog | null>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const isWeekEmpty = rota.shifts.length === 0;
  const canDraft =
    !isWeekEmpty && canDraftWithAi({ weekStarted, planAllowsDraft: venue.canDraftRota, status: rota.status });

  const giveFocusBackToMore = (event: Event) => {
    event.preventDefault();
    moreButton.current?.focus();
  };
  const changeDialog = (dialog: MoreDialog) => (isOpen: boolean) => setOpenDialog(isOpen ? dialog : null);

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
          {canDraft && (
            <DropdownMenuItem className="min-h-11 text-base" onSelect={() => setOpenDialog('draft')}>
              {t('rota.draft.button')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className="min-h-11 text-base" onSelect={() => setOpenDialog('add-row')}>
            {t('rota.addRow.label')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <FormDialog
        open={openDialog === 'draft'}
        onOpenChange={changeDialog('draft')}
        onCloseAutoFocus={giveFocusBackToMore}
        title={t('rota.draft.title')}
        description={t('rota.draft.description')}
      >
        <DraftWithAiPanel rotaRef={rotaRef} />
      </FormDialog>
      <FormDialog
        open={openDialog === 'add-row'}
        onOpenChange={changeDialog('add-row')}
        onCloseAutoFocus={giveFocusBackToMore}
        title={t('rota.addRow.label')}
        description={t('rota.phone.addRowDescription')}
      >
        <AddRowForm rotaRef={rotaRef} onAdded={() => setOpenDialog(null)} />
      </FormDialog>
    </>
  );
}
