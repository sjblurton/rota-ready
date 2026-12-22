import { formatLocalDate, rotaStatus } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { RotaActionButton } from '@/features/rota/components/rota-page/rota-action-button/rota-action-button';
import {
  publishBlockNoteId,
  usePublishBlock,
} from '@/features/rota/components/rota-page/use-publish-block/use-publish-block';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useNotifyDialog } from '@/features/rota/components/rota-page/use-notify-dialog/use-notify-dialog';
import { usePublishRota } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { PublishWarnings } from '@/features/rota/components/rota-page/publish-warnings/publish-warnings';
import { useRotaRefreshOnOpen } from '@/features/rota/components/rota-page/use-rota-refresh-on-open/use-rota-refresh-on-open';
import { NotifyResultList } from '@/features/rota/components/rota-page/notify-result-list/notify-result-list';

interface PublishRotaDialogProps {
  rotaRef: RotaRef;
}

export function PublishRotaDialog({ rotaRef }: PublishRotaDialogProps) {
  const { t } = useTranslation();
  const confirmNoteId = useId();
  const { isBlocked, noteKey } = usePublishBlock(rotaRef);
  const isPublished = useRotaWeek(rotaRef).status === rotaStatus.published;
  const { open, changeOpen, confirm, isPending, result, notified } = useNotifyDialog(usePublishRota, rotaRef);
  const { refreshOnOpen, rotaIsFresh } = useRotaRefreshOnOpen(rotaRef);

  if (isPublished && !open) {
    return null;
  }

  const date = formatLocalDate(rotaRef.weekStart, { withYear: true });

  const trigger = isPublished ? undefined : (
    <RotaActionButton disabled={isBlocked} aria-describedby={isBlocked ? publishBlockNoteId : undefined}>
      {t('rota.publish.button')}
    </RotaActionButton>
  );
  const changeOpenAndRefresh = (isNextOpen: boolean) => {
    changeOpen(isNextOpen);
    refreshOnOpen(isNextOpen);
  };

  if (result && notified) {
    return (
      <ConfirmDialog
        open={open}
        onOpenChange={changeOpenAndRefresh}
        trigger={trigger}
        wide
        title={t('rota.publish.publishedTitle', { date })}
        description={
          notified.length === 0
            ? t(`rota.publish.nobodyToNotify.${result.notifiedBy}`)
            : t(`rota.publish.notified.${result.notifiedBy}`)
        }
        confirmLabel={t('rota.publish.done')}
      >
        <NotifyResultList rotaRef={rotaRef} result={result} />
        <HelpLink task="publish-and-send-staff-links" />
      </ConfirmDialog>
    );
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={changeOpenAndRefresh}
      trigger={trigger}
      wide
      title={t('rota.publish.title', { date })}
      description={t('rota.publish.description')}
      cancelLabel={t('rota.publish.cancel')}
      confirmLabel={t('rota.publish.confirm')}
      isConfirmDisabled={isPending || !rotaIsFresh || isBlocked}
      confirmDescribedBy={isBlocked ? confirmNoteId : undefined}
      onConfirm={confirm}
    >
      <PublishWarnings rotaRef={rotaRef} />
      {noteKey && (
        <p id={confirmNoteId} className="text-sm">
          {t(noteKey)}
        </p>
      )}
      <HelpLink task="publish-and-send-staff-links" />
    </ConfirmDialog>
  );
}
