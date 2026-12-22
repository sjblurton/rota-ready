import { SparklesIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogClose } from '@/components/dialog-close/dialog-close';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { useIsManager } from '@/features/venues/hooks/use-is-manager/use-is-manager';
import { ProPlanCard } from '@/features/plans/components/pro-plan-card/pro-plan-card';

export function UpgradeToProDialog({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();
  const isManager = useIsManager(loggedIn);
  const [open, setOpen] = useState(false);

  if (isManager) {
    return null;
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button size="sm" aria-label={t('plans.upgrade.button')}>
          <SparklesIcon aria-hidden data-icon="inline-start" />
          <span className="sm:hidden">{t('plans.upgrade.buttonShort')}</span>
          <span className="hidden sm:inline">{t('plans.upgrade.button')}</span>
        </Button>
      }
      title={t('plans.upgrade.title')}
      description={t('plans.upgrade.description')}
    >
      <ProPlanCard />
      <DialogFooter>
        <DialogClose>
          <Button variant="outline">{t('plans.upgrade.close')}</Button>
        </DialogClose>
      </DialogFooter>
    </FormDialog>
  );
}
