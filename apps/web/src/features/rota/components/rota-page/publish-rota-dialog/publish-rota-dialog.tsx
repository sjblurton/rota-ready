import { formatLocalDate, rotaStatus } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shadcn/components/ui/alert-dialog';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { Button } from '@/shadcn/components/ui/button';
import { draftStatus } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { useRotaDraft } from '@/features/rota/components/rota-page/use-rota-draft/use-rota-draft';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useNotifyDialog } from '@/features/rota/components/rota-page/use-notify-dialog/use-notify-dialog';
import { usePublishRota } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { PublishWarnings } from '@/features/rota/components/rota-page/publish-warnings/publish-warnings';
import { useRotaRefreshOnOpen } from '@/features/rota/components/rota-page/use-rota-refresh-on-open/use-rota-refresh-on-open';
import { NotifyResultList } from '@/features/rota/components/rota-page/notify-result-list/notify-result-list';

interface PublishRotaDialogProps {
  rotaRef: RotaRef;
  isInBar?: boolean;
}

export function PublishRotaDialog({ rotaRef, isInBar = false }: PublishRotaDialogProps) {
  const { t } = useTranslation();
  const draftingNoticeId = useId();
  const isDrafting = useRotaDraft().controls.state.status === draftStatus.drafting;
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
      {!isPublished && isDrafting && (
        <span id={draftingNoticeId} className="sr-only">
          {t('rota.publish.waitForDraft')}
        </span>
      )}
      {!isPublished && (
        <AlertDialogTrigger asChild>
          <Button
            size={isInBar ? 'lg' : 'sm'}
            className={isInBar ? 'h-11 flex-1 text-base' : undefined}
            disabled={isDrafting}
            aria-describedby={isDrafting ? draftingNoticeId : undefined}
          >
            {t('rota.publish.button')}
          </Button>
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
            <HelpLink task="publish-and-send-staff-links" />
            <AlertDialogFooter>
              <AlertDialogCancel>{t('rota.publish.cancel')}</AlertDialogCancel>
              <AlertDialogAction disabled={isPending || !rotaIsFresh} onClick={confirm}>
                {t('rota.publish.confirm')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
