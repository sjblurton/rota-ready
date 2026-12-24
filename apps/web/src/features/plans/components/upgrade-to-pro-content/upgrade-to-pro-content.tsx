import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { ProPlanCard } from '@/features/plans/components/pro-plan-card/pro-plan-card';

type UpgradeToProContentProps = Pick<ComponentProps<typeof DialogContent>, 'onCloseAutoFocus'>;

export function UpgradeToProContent({ onCloseAutoFocus }: UpgradeToProContentProps) {
  const { t } = useTranslation();

  return (
    <DialogContent size="medium" {...(onCloseAutoFocus && { onCloseAutoFocus })}>
      <DialogHeader>
        <DialogTitle>{t('plans.upgrade.title')}</DialogTitle>
        <DialogDescription>{t('plans.upgrade.description')}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <ProPlanCard />
      </DialogBody>
    </DialogContent>
  );
}
