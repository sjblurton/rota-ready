import { AlertDialogFooter } from '@/components/alert-dialog-footer/alert-dialog-footer';
import { formatLocalDate, rotaStatus } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertDialog } from '@/components/alert-dialog/alert-dialog';
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shadcn/components/ui/alert-dialog';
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

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        changeOpen(nextOpen);
        refreshOnOpen(nextOpen);
      }}
    >
      {!isPublished && (
        <AlertDialogTrigger asChild>
          <RotaActionButton disabled={isBlocked} aria-describedby={isBlocked ? publishBlockNoteId : undefined}>
            {t('rota.publish.button')}
          </RotaActionButton>
        </AlertDialogTrigger>
      )}
      <AlertDialogContent className="data-[size=default]:sm:max-w-md">
        {result && notified ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('rota.publish.publishedTitle', { date })}</AlertDialogTitle>
              <AlertDialogDescription>
                {notified.length === 0
                  ? t(`rota.publish.nobodyToNotify.${result.notifiedBy}`)
                  : t(`rota.publish.notified.${result.notifiedBy}`)}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <NotifyResultList rotaRef={rotaRef} result={result} />
            <HelpLink task="publish-and-send-staff-links" />
            <AlertDialogFooter>
              <AlertDialogAction>{t('rota.publish.done')}</AlertDialogAction>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('rota.publish.title', { date })}</AlertDialogTitle>
              <AlertDialogDescription>{t('rota.publish.description')}</AlertDialogDescription>
            </AlertDialogHeader>
            <PublishWarnings rotaRef={rotaRef} />
            {noteKey && (
              <p id={confirmNoteId} className="text-sm">
                {t(noteKey)}
              </p>
            )}
            <HelpLink task="publish-and-send-staff-links" />
            <AlertDialogFooter>
              <AlertDialogCancel>{t('rota.publish.cancel')}</AlertDialogCancel>
              <AlertDialogAction
                disabled={isPending || !rotaIsFresh || isBlocked}
                aria-describedby={isBlocked ? confirmNoteId : undefined}
                onClick={confirm}
              >
                {t('rota.publish.confirm')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
