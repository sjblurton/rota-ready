import { ShareIcon, SquarePlusIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { IphoneGuideStep } from './iphone-guide-step/iphone-guide-step';

export function IphoneGuideDialog({ children }: { children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t('staffLink.install.iphone.title')}</DialogTitle>
        </DialogHeader>
        <DialogBody gap="loose">
          <ol className="flex flex-col gap-6">
            <IphoneGuideStep icon={ShareIcon} iconName={t('staffLink.install.iphone.shareIcon')}>
              {t('staffLink.install.iphone.share')}
            </IphoneGuideStep>
            <IphoneGuideStep icon={SquarePlusIcon} iconName={t('staffLink.install.iphone.addIcon')}>
              {t('staffLink.install.iphone.add')}
            </IphoneGuideStep>
          </ol>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
