import { formatLocalDate, notifiedBy, rotaStatus } from '@rota-ready/shared';
import { useState, type MouseEvent } from 'react';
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
import { Button } from '@/shadcn/components/ui/button';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePublishRota } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { NotifyResultList } from '@/features/rota/components/rota-page/notify-result-list/notify-result-list';

interface PublishRotaDialogProps {
  rotaRef: RotaRef;
}

export function PublishRotaDialog({ rotaRef }: PublishRotaDialogProps) {
  const { t } = useTranslation();
  const published = useRotaWeek(rotaRef).status === rotaStatus.published;
  const [open, setOpen] = useState(false);
  const date = formatLocalDate(rotaRef.weekStart, { withYear: true });
  const publish = usePublishRota(rotaRef, { onAlreadyPublished: () => setOpen(false) });
  const result = publish.data;
  const notified = result && (result.notifiedBy === notifiedBy.rota_ready ? result.emails : result.staffMembers);

  function confirm(event: MouseEvent) {
    event.preventDefault();
    publish.mutate();
  }

  if (published && !open) return null;

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {!published && (
        <AlertDialogTrigger asChild>
          <Button size="sm">{t('rota.publish.button')}</Button>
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
            <AlertDialogFooter>
              <AlertDialogCancel>{t('rota.publish.cancel')}</AlertDialogCancel>
              <AlertDialogAction disabled={publish.isPending} onClick={confirm}>
                {t('rota.publish.confirm')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
