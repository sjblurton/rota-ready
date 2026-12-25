import { formatLocalDate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { NotifyDialogContent } from '@/features/rota/components/notify-dialog-content/notify-dialog-content';
import type { SendResult, SentRota } from '@/features/rota/utils/sent-rota/sent-rota';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose } from '@/shadcn/components/ui/dialog';
import { notifiedOf } from './notified-of';
import { NotifyResultList } from './notify-result-list/notify-result-list';

const helpTasks = {
  publish: 'publish-and-send-staff-links',
  sendUpdates: 'change-a-published-week',
} as const;

interface NotifyResultProps {
  sent: SentRota;
  result: SendResult;
  namesDepartment?: boolean;
}

export function NotifyResult({ sent, result, namesDepartment = false }: NotifyResultProps) {
  const { t } = useTranslation();
  const { action, rotaRef, today, timeZone, departmentName } = sent;
  const date = formatLocalDate(rotaRef.weekStart, { withYear: true });
  const notified = notifiedOf(result);
  const titles = {
    publish: {
      phone: t('rota.publish.phonePublishedTitle'),
      computer: t('rota.publish.publishedTitle', { date }),
    },
    sendUpdates: {
      phone: t(`rota.sendUpdates.phoneResultTitle.${result.notifiedBy}`),
      computer: t(`rota.sendUpdates.resultTitle.${result.notifiedBy}`, { date }),
    },
  };

  return (
    <NotifyDialogContent
      title={titles[action]}
      departmentName={namesDepartment ? departmentName : undefined}
      weekStart={rotaRef.weekStart}
      today={today}
      description={
        notified.length === 0
          ? t(`rota.${action}.nobodyToNotify.${result.notifiedBy}`)
          : t(`rota.${action}.notified.${result.notifiedBy}`)
      }
      buttons={
        <DialogClose asChild>
          <Button>{t(`rota.${action}.done`)}</Button>
        </DialogClose>
      }
    >
      <NotifyResultList timeZone={timeZone} result={result} />
      <HelpLink task={helpTasks[action]} />
    </NotifyDialogContent>
  );
}
