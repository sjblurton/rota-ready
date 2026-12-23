import { SparklesIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { useIsManager } from '@/features/venues/hooks/use-is-manager/use-is-manager';
import { ProPlanCard } from '@/features/plans/components/pro-plan-card/pro-plan-card';

export function UpgradeToProDialog({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();
  const isManager = useIsManager(loggedIn);

  if (isManager) {
    return null;
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" aria-label={t('plans.upgrade.button')}>
          <SparklesIcon aria-hidden data-icon="inline-start" />
          <span className="sm:hidden">{t('plans.upgrade.buttonShort')}</span>
          <span className="hidden sm:inline">{t('plans.upgrade.button')}</span>
        </Button>
      </DialogTrigger>
      <DialogContent size="medium">
        <DialogHeader>
          <DialogTitle>{t('plans.upgrade.title')}</DialogTitle>
          <DialogDescription>{t('plans.upgrade.description')}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <ProPlanCard />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
