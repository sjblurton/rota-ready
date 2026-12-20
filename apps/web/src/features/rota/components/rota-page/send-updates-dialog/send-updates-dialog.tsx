import { formatLocalDate } from '@rota-ready/shared';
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
import { useHasUnsentChanges, useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useNotifyDialog } from '@/features/rota/components/rota-page/use-notify-dialog/use-notify-dialog';
import { useSendUpdates } from '@/features/rota/components/rota-page/notify-staff-mutations/notify-staff-mutations';
import { NotifyResultList } from '@/features/rota/components/rota-page/notify-result-list/notify-result-list';

interface SendUpdatesDialogProps {
  rotaRef: RotaRef;
  isInBar?: boolean;
}

export function SendUpdatesDialog({ rotaRef, isInBar = false }: SendUpdatesDialogProps) {
  const { t } = useTranslation();
  const hasUnsentChanges = useHasUnsentChanges(rotaRef);
  const { open, changeOpen, confirm, isPending, result, notified } = useNotifyDialog(useSendUpdates, rotaRef);
  const { staffNotifiedBy } = useRotaWeek(rotaRef);

  if (!hasUnsentChanges && !open) {
    return null;
  }

  const date = formatLocalDate(rotaRef.weekStart, { withYear: true });

  return (
    <AlertDialog open={open} onOpenChange={changeOpen}>
      <AlertDialogTrigger asChild>
        <Button size={isInBar ? 'lg' : 'sm'} className={isInBar ? 'h-11 flex-1 text-base' : undefined}>
          {t('rota.sendUpdates.button')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="data-[size=default]:sm:max-w-md">
        {result && notified ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t(`rota.sendUpdates.resultTitle.${result.notifiedBy}`, { date })}</AlertDialogTitle>
              <AlertDialogDescription>
                {notified.length === 0
                  ? t(`rota.sendUpdates.nobodyToNotify.${result.notifiedBy}`)
                  : t(`rota.sendUpdates.notified.${result.notifiedBy}`)}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <NotifyResultList rotaRef={rotaRef} result={result} />
            <HelpLink task="change-a-published-week" />
            <AlertDialogFooter>
              <AlertDialogAction>{t('rota.sendUpdates.done')}</AlertDialogAction>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('rota.sendUpdates.title', { date })}</AlertDialogTitle>
              <AlertDialogDescription>{t(`rota.sendUpdates.description.${staffNotifiedBy}`)}</AlertDialogDescription>
            </AlertDialogHeader>
            <HelpLink task="change-a-published-week" />
            <AlertDialogFooter>
              <AlertDialogCancel>{t('rota.sendUpdates.cancel')}</AlertDialogCancel>
              <AlertDialogAction disabled={isPending} onClick={confirm}>
                {t('rota.sendUpdates.confirm')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
