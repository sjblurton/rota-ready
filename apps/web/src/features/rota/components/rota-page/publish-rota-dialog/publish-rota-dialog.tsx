import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { formatLocalDate, rotaStatus } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { Dialog } from '@/components/dialog/dialog';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { NotifyDialogContent } from '@/features/rota/components/rota-page/notify-dialog-content/notify-dialog-content';
import { NotifyResultList } from '@/features/rota/components/rota-page/notify-result-list/notify-result-list';
import { PublishWarnings } from '@/features/rota/components/rota-page/publish-warnings/publish-warnings';
import { RotaActionButton } from '@/features/rota/components/rota-page/rota-action-button/rota-action-button';
import { publishBlockNoteId } from '@/features/rota/components/rota-page/use-publish-block/use-publish-block';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose, DialogTrigger } from '@/shadcn/components/ui/dialog';
import { usePublishRotaDialog } from './use-publish-rota-dialog/use-publish-rota-dialog';

interface PublishRotaDialogProps {
  rotaRef: RotaRef;
  today: string;
}

export function PublishRotaDialog({ rotaRef, today }: PublishRotaDialogProps) {
  const { t } = useTranslation();
  const confirmNoteId = useId();
  const isManager = useIsManagerOf(rotaRef.venueId);
  const {
    open,
    openOrClose,
    confirm,
    isPending,
    result,
    notified,
    isBlocked,
    noteKey,
    rotaIsFresh,
    status,
    staffNotifiedBy,
    timeZone,
    week,
  } = usePublishRotaDialog(rotaRef);
  const isPublished = status === rotaStatus.published;

  if (isPublished && !open) {
    return null;
  }

  const date = formatLocalDate(rotaRef.weekStart, { withYear: true });

  return (
    <Dialog open={open} onOpenChange={openOrClose}>
      {!isPublished && (
        <DialogTrigger asChild>
          <RotaActionButton disabled={isBlocked} aria-describedby={isBlocked ? publishBlockNoteId : undefined}>
            {t('rota.publish.button')}
          </RotaActionButton>
        </DialogTrigger>
      )}
      {result && notified ? (
        <NotifyDialogContent
          isResult
          title={{
            phone: t('rota.publish.phonePublishedTitle'),
            computer: t('rota.publish.publishedTitle', { date }),
          }}
          weekStart={rotaRef.weekStart}
          today={today}
          description={
            notified.length === 0
              ? t(`rota.publish.nobodyToNotify.${result.notifiedBy}`)
              : t(`rota.publish.notified.${isManager ? 'manager' : result.notifiedBy}`)
          }
          buttons={
            <DialogClose asChild>
              <Button variant={notified.length > 0 ? 'outline' : 'default'}>{t('rota.publish.done')}</Button>
            </DialogClose>
          }
        >
          <NotifyResultList timeZone={timeZone} week={week} result={result} />
          <HelpLink task="publish-and-send-staff-links" />
        </NotifyDialogContent>
      ) : (
        <NotifyDialogContent
          title={{ phone: t('rota.publish.phoneTitle'), computer: t('rota.publish.title', { date }) }}
          weekStart={rotaRef.weekStart}
          today={today}
          description={t(`rota.publish.description.${isManager ? 'manager' : staffNotifiedBy}`)}
          isSending={isPending}
          buttons={
            <>
              <DialogClose asChild>
                <DialogCancel disabled={isPending}>{t('rota.publish.cancel')}</DialogCancel>
              </DialogClose>
              <Button
                disabled={isPending || !rotaIsFresh || isBlocked}
                aria-describedby={isBlocked ? confirmNoteId : undefined}
                onClick={confirm}
              >
                {isPending ? t('rota.publish.publishing') : t('rota.publish.confirm')}
              </Button>
            </>
          }
        >
          <PublishWarnings rotaRef={rotaRef} />
          {noteKey && (
            <p id={confirmNoteId} className="text-sm">
              {t(noteKey)}
            </p>
          )}
          <HelpLink task="publish-and-send-staff-links" />
        </NotifyDialogContent>
      )}
    </Dialog>
  );
}
