import { formatLocalDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { RotaActionButton } from '@/features/rota/components/rota-page/rota-action-button/rota-action-button';
import { useHasUnsentChanges, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useNotifyDialog } from '@/features/rota/components/rota-page/use-notify-dialog/use-notify-dialog';
import { useSendUpdates } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { NotifyResultList } from '@/features/rota/components/rota-page/notify-result-list/notify-result-list';

interface SendUpdatesDialogProps {
  rotaRef: RotaRef;
}

export function SendUpdatesDialog({ rotaRef }: SendUpdatesDialogProps) {
  const { t } = useTranslation();
  const hasUnsentChanges = useHasUnsentChanges(rotaRef);
  const { open, changeOpen, confirm, isPending, result, notified } = useNotifyDialog(useSendUpdates, rotaRef);
  const { staffNotifiedBy } = useRotaWeek(rotaRef);

  if (!hasUnsentChanges && !open) {
    return null;
  }

  const date = formatLocalDate(rotaRef.weekStart, { withYear: true });

  const trigger = <RotaActionButton>{t('rota.sendUpdates.button')}</RotaActionButton>;

  if (result && notified) {
    return (
      <ConfirmDialog
        open={open}
        onOpenChange={changeOpen}
        trigger={trigger}
        wide
        title={t(`rota.sendUpdates.resultTitle.${result.notifiedBy}`, { date })}
        description={
          notified.length === 0
            ? t(`rota.sendUpdates.nobodyToNotify.${result.notifiedBy}`)
            : t(`rota.sendUpdates.notified.${result.notifiedBy}`)
        }
        confirmLabel={t('rota.sendUpdates.done')}
      >
        <NotifyResultList rotaRef={rotaRef} result={result} />
        <HelpLink task="change-a-published-week" />
      </ConfirmDialog>
    );
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={changeOpen}
      trigger={trigger}
      wide
      title={t('rota.sendUpdates.title', { date })}
      description={t(`rota.sendUpdates.description.${staffNotifiedBy}`)}
      cancelLabel={t('rota.sendUpdates.cancel')}
      confirmLabel={t('rota.sendUpdates.confirm')}
      isConfirmDisabled={isPending}
      onConfirm={confirm}
    >
      <HelpLink task="change-a-published-week" />
    </ConfirmDialog>
  );
}
