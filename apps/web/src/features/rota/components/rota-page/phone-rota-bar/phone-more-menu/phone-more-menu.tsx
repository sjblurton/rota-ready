import { EllipsisIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { AddRowForm } from '@/features/rota/components/rota-page/add-row-form/add-row-form';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { Button } from '@/shadcn/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shadcn/components/ui/dropdown-menu';
import { usePhoneMoreMenu } from './use-phone-more-menu/use-phone-more-menu';

interface PhoneMoreMenuProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function PhoneMoreMenu({ rotaRef, weekStarted }: PhoneMoreMenuProps) {
  const { t } = useTranslation();
  const {
    moreButton,
    giveFocusBackToMore,
    shouldOfferDraft,
    openDraftFromMore,
    isAddRowOpen,
    addRowSession,
    openAddRow,
    changeAddRowOpen,
    closeAddRowOpenedAs,
  } = usePhoneMoreMenu({ rotaRef, weekStarted });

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
            <DropdownMenuItem className="min-h-11 text-base" onSelect={openDraftFromMore}>
              {t('rota.draft.button')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className="min-h-11 text-base" onSelect={openAddRow}>
            {t('rota.addRow.label')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={isAddRowOpen} onOpenChange={changeAddRowOpen}>
        <DialogContent onCloseAutoFocus={giveFocusBackToMore}>
          <DialogHeader>
            <DialogTitle>{t('rota.addRow.label')}</DialogTitle>
            <DialogDescription>{t('rota.phone.addRowDescription')}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <AddRowForm key={addRowSession} rotaRef={rotaRef} onAdded={() => closeAddRowOpenedAs(addRowSession)} />
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
