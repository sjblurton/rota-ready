import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { formatLocalDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { Dialog } from '@/components/dialog/dialog';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { NotifyDialogContent } from '@/features/rota/components/rota-page/notify-dialog-content/notify-dialog-content';
import { NotifyResultList } from '@/features/rota/components/rota-page/notify-result-list/notify-result-list';
import { RotaActionButton } from '@/features/rota/components/rota-page/rota-action-button/rota-action-button';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose, DialogTrigger } from '@/shadcn/components/ui/dialog';
import { useSendUpdatesDialog } from './use-send-updates-dialog/use-send-updates-dialog';

interface SendUpdatesDialogProps {
  rotaRef: RotaRef;
  today: string;
}

export function SendUpdatesDialog({ rotaRef, today }: SendUpdatesDialogProps) {
  const { t } = useTranslation();
  const isManager = useIsManagerOf(rotaRef.venueId);
  const { open, openOrClose, confirm, isPending, result, notified, hasUnsentChanges, staffNotifiedBy, timeZone, week } =
    useSendUpdatesDialog(rotaRef);

  if (!hasUnsentChanges && !open) {
    return null;
  }

  const date = formatLocalDate(rotaRef.weekStart, { withYear: true });

  return (
    <Dialog open={open} onOpenChange={openOrClose}>
      <DialogTrigger asChild>
        <RotaActionButton>{t('rota.sendUpdates.button')}</RotaActionButton>
      </DialogTrigger>
      {result && notified ? (
        <NotifyDialogContent
          isResult
          title={{
            phone: t(`rota.sendUpdates.phoneResultTitle.${result.notifiedBy}`),
            computer: t(`rota.sendUpdates.resultTitle.${result.notifiedBy}`, { date }),
          }}
          weekStart={rotaRef.weekStart}
          today={today}
          description={
            notified.length === 0
              ? t(`rota.sendUpdates.nobodyToNotify.${result.notifiedBy}`)
              : t(`rota.sendUpdates.notified.${isManager ? 'manager' : result.notifiedBy}`)
          }
          buttons={
            <DialogClose asChild>
              <Button variant={notified.length > 0 ? 'outline' : 'default'}>{t('rota.sendUpdates.done')}</Button>
            </DialogClose>
          }
        >
          <NotifyResultList timeZone={timeZone} week={week} result={result} />
          <HelpLink task="change-a-published-week" />
        </NotifyDialogContent>
      ) : (
        <NotifyDialogContent
          title={{ phone: t('rota.sendUpdates.phoneTitle'), computer: t('rota.sendUpdates.title', { date }) }}
          weekStart={rotaRef.weekStart}
          today={today}
          description={t(`rota.sendUpdates.description.${isManager ? 'manager' : staffNotifiedBy}`)}
          isSending={isPending}
          buttons={
            <>
              <DialogClose asChild>
                <DialogCancel disabled={isPending}>{t('rota.sendUpdates.cancel')}</DialogCancel>
              </DialogClose>
              <Button disabled={isPending} onClick={confirm}>
                {isPending ? t('rota.sendUpdates.sending') : t('rota.sendUpdates.confirm')}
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
