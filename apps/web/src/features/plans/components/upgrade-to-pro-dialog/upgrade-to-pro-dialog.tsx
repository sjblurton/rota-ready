import { SparklesIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Dialog } from '@/components/dialog/dialog';
import { UpgradeToProContent } from '@/features/plans/components/upgrade-to-pro-content/upgrade-to-pro-content';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { useIsManager } from '@/features/venues/hooks/use-is-manager/use-is-manager';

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
      <UpgradeToProContent />
    </Dialog>
  );
}
