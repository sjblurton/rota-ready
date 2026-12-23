import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DraftWithAiPanel } from '@/features/rota/components/rota-page/draft-with-ai-panel/draft-with-ai-panel';
import { RotaDraftContext } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useRotaDraftDialog } from './use-rota-draft-dialog/use-rota-draft-dialog';

interface RotaDraftProps {
  rotaRef: RotaRef;
  children: ReactNode;
}

export function RotaDraft({ rotaRef, children }: RotaDraftProps) {
  const { t } = useTranslation();
  const { isPhone, panel, controls, isOpen, setIsOpen, open, giveFocusBack, moreButton } = useRotaDraftDialog(rotaRef);

  return (
    <RotaDraftContext value={{ controls, open, panel, moreButton }}>
      {children}
      {isPhone && (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogContent onCloseAutoFocus={giveFocusBack}>
            <DialogHeader>
              <DialogTitle>{t('rota.draft.title')}</DialogTitle>
              <DialogDescription>{t('rota.draft.description')}</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <DraftWithAiPanel ref={panel} rotaRef={rotaRef} controls={controls} />
            </DialogBody>
          </DialogContent>
        </Dialog>
      )}
    </RotaDraftContext>
  );
}
