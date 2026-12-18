import { formatLocalDate, rotaStatus } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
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
import { rotaQuery, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useNotifyDialog } from '@/features/rota/components/rota-page/use-notify-dialog/use-notify-dialog';
import { usePublishRota } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { NotifyResultList } from '@/features/rota/components/rota-page/notify-result-list/notify-result-list';

interface PublishRotaDialogProps {
  rotaRef: RotaRef;
}

export function PublishRotaDialog({ rotaRef }: PublishRotaDialogProps) {
  const { t } = useTranslation();
  const published = useRotaWeek(rotaRef).status === rotaStatus.published;
  const { open, changeOpen, confirm, isPending, result, notified } = useNotifyDialog(usePublishRota, rotaRef);
  const refresh = useQuery({ ...rotaQuery(rotaRef), staleTime: 0, enabled: open && !result });
  const refreshError = refresh.error;
  useEffect(() => {
    if (refreshError) toastApiError(t, refreshError);
  }, [refreshError, t]);
  const date = formatLocalDate(rotaRef.weekStart, { withYear: true });

  if (published && !open) return null;

  return (
    <AlertDialog open={open} onOpenChange={changeOpen}>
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
            <HelpLink task="publish-and-send-staff-links" />
            <AlertDialogFooter>
              <AlertDialogCancel>{t('rota.publish.cancel')}</AlertDialogCancel>
              <AlertDialogAction disabled={isPending || refresh.isFetching || refresh.isError} onClick={confirm}>
                {t('rota.publish.confirm')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
