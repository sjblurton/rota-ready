import { formatLocalDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { Dialog } from '@/components/dialog/dialog';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { NotifyDialogContent } from '@/features/rota/components/notify-dialog-content/notify-dialog-content';
import { NotifyResult } from '@/features/rota/components/notify-result/notify-result';
import { useSendUpdates } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { RotaActionButton } from '@/features/rota/components/rota-page/rota-action-button/rota-action-button';
import { useNotifyDialog } from '@/features/rota/components/rota-page/use-notify-dialog/use-notify-dialog';
import { useHasUnsentChanges, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose, DialogTrigger } from '@/shadcn/components/ui/dialog';

interface SendUpdatesDialogProps {
  rotaRef: RotaRef;
  today: string;
}

export function SendUpdatesDialog({ rotaRef, today }: SendUpdatesDialogProps) {
  const { t } = useTranslation();
  const hasUnsentChanges = useHasUnsentChanges(rotaRef);
  const { open, changeOpen, confirm, isPending, result, sent } = useNotifyDialog(
    { action: 'sendUpdates', rotaRef, today },
    useSendUpdates,
  );
  const { staffNotifiedBy } = useRotaWeek(rotaRef);

  if (!hasUnsentChanges && !open) {
    return null;
  }

  const date = formatLocalDate(rotaRef.weekStart, { withYear: true });

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <RotaActionButton>{t('rota.sendUpdates.button')}</RotaActionButton>
      </DialogTrigger>
      {result ? (
        <NotifyResult sent={sent} result={result} />
      ) : (
        <NotifyDialogContent
          title={{ phone: t('rota.sendUpdates.phoneTitle'), computer: t('rota.sendUpdates.title', { date }) }}
          weekStart={rotaRef.weekStart}
          today={today}
          description={t(`rota.sendUpdates.description.${staffNotifiedBy}`)}
          buttons={
            <>
              <DialogClose asChild>
                <DialogCancel>{t('rota.sendUpdates.cancel')}</DialogCancel>
              </DialogClose>
              <Button disabled={isPending} onClick={confirm}>
                {t('rota.sendUpdates.confirm')}
              </Button>
            </>
          }
        >
          <HelpLink task="change-a-published-week" />
        </NotifyDialogContent>
      )}
    </Dialog>
  );
}
