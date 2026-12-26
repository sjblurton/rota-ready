import { formatWeekRange } from '@rota-ready/shared';
import { LoaderCircleIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { AddRowForm } from '@/features/rota/components/rota-page/add-row-form/add-row-form';
import { BigButton } from '@/features/rota/components/rota-page/phone-rota/big-button/big-button';
import { RotaActionButton } from '@/features/rota/components/rota-page/rota-action-button/rota-action-button';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { usePhoneMore } from './use-phone-more/use-phone-more';

interface PhoneMoreProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
  today: string;
}

export function PhoneMore({ rotaRef, weekStarted, today }: PhoneMoreProps) {
  const { t } = useTranslation();
  const dates = t('rota.phone.weekRange', formatWeekRange(rotaRef.weekStart, { today }));
  const {
    moreButton,
    canCopy,
    canDraft,
    canAdd,
    canDiscard,
    hasActions,
    isAskingToDiscard,
    discard,
    isCopying,
    copy,
    draft,
    addSomeone,
    giveFocusBackToMore,
    isMoreOpen,
    changeMoreOpen,
    moveFocusAfterMore,
    isAddRowOpen,
    addRowSession,
    changeAddRowOpen,
    closeAddRowOpenedAs,
  } = usePhoneMore({ rotaRef, weekStarted, dates });

  return (
    <>
      <Dialog open={isMoreOpen} onOpenChange={changeMoreOpen}>
        {hasActions && (
          <DialogTrigger asChild>
            <RotaActionButton ref={moreButton} emphasis="secondary">
              {t('rota.phone.more')}
            </RotaActionButton>
          </DialogTrigger>
        )}
        <DialogContent onCloseAutoFocus={moveFocusAfterMore}>
          <DialogHeader>
            <DialogTitle>{t('rota.phone.more')}</DialogTitle>
            <DialogDescription>{dates}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-3">
              {canCopy && (
                <BigButton
                  variant="outline"
                  className="min-h-17"
                  disabled={isCopying}
                  onClick={(event) => copy(event.currentTarget)}
                >
                  {isCopying && <LoaderCircleIcon aria-hidden="true" className="animate-spin" />}
                  {t('rota.copyLastWeek.button')}
                </BigButton>
              )}
              {canDraft && (
                <BigButton variant="outline" className="min-h-17" onClick={draft}>
                  {t('rota.draft.button')}
                </BigButton>
              )}
              {canAdd && (
                <BigButton variant="outline" className="min-h-17" onClick={addSomeone}>
                  {t('rota.phone.addSomeone')}
                </BigButton>
              )}
              {canDiscard && (
                <BigButton variant="outline" className="min-h-17" aria-busy={isAskingToDiscard} onClick={discard}>
                  {isAskingToDiscard && <LoaderCircleIcon aria-hidden="true" className="animate-spin" />}
                  {t('rota.discard.button')}
                </BigButton>
              )}
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
      <Dialog open={isAddRowOpen} onOpenChange={changeAddRowOpen}>
        <DialogContent onCloseAutoFocus={giveFocusBackToMore}>
          <DialogHeader>
            <DialogTitle>{t('rota.phone.addSomeone')}</DialogTitle>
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
