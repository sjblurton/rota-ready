import { emailStatus, type PublishResult, type SendUpdatesResult } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { MessageGroupButton } from './message-group-button/message-group-button';
import type { NotifiedWeek } from '@/features/rota/components/rota-page/notified-week/notified-week';
import { NotifyGroup } from './notify-group/notify-group';
import { useNotifyResultList } from './use-notify-result-list/use-notify-result-list';

interface NotifyResultListProps {
  timeZone: string;
  week: NotifiedWeek;
  result: PublishResult | SendUpdatesResult;
}

export function NotifyResultList({ timeZone, week, result }: NotifyResultListProps) {
  const { t } = useTranslation();
  const { people, unsent, isForOwnerToSend } = useNotifyResultList(result);

  if (people.length === 0) {
    return null;
  }

  return (
    <>
      <MessageGroupButton week={week} />
      <NotifyGroup
        heading={t(isForOwnerToSend ? 'rota.notify.askOwner' : 'rota.notify.sendYourself')}
        timeZone={timeZone}
        week={week}
        people={unsent}
      />
      <NotifyGroup
        heading={t('rota.notify.emailed')}
        timeZone={timeZone}
        week={week}
        people={people.filter(({ status }) => status === emailStatus.sent)}
      />
    </>
  );
}
