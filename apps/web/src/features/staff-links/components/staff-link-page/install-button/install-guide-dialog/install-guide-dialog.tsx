import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { isIphone } from '../../is-iphone/is-iphone';
import { AndroidGuideSteps } from './android-guide-steps/android-guide-steps';
import { IphoneGuideSteps } from './iphone-guide-steps/iphone-guide-steps';

export function InstallGuideDialog({ children }: { children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t('staffLink.install.guideTitle')}</DialogTitle>
        </DialogHeader>
        <DialogBody gap="loose">
          <ol className="flex flex-col gap-6">{isIphone() ? <IphoneGuideSteps /> : <AndroidGuideSteps />}</ol>
          <HelpLink task="put-your-shifts-on-your-phone" />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
