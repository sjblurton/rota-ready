import { emailStatus, notifiedBy, type PublishResult, type SendUpdatesResult } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { NotifyGroup } from './notify-group/notify-group';
import type { PersonToNotify } from './person-to-notify';

interface NotifyResultListProps {
  timeZone: string;
  result: PublishResult | SendUpdatesResult;
}

function peopleOf(result: PublishResult | SendUpdatesResult): PersonToNotify[] {
  return result.notifiedBy === notifiedBy.rota_ready ? result.emails : result.staffMembers;
}

export function NotifyResultList({ timeZone, result }: NotifyResultListProps) {
  const { t } = useTranslation();
  const people = peopleOf(result);

  return (
    <>
      <NotifyGroup
        heading={t('rota.notify.sendYourself')}
        timeZone={timeZone}
        people={people.filter(({ status }) => status !== emailStatus.sent)}
      />
      <NotifyGroup
        heading={t('rota.notify.emailed')}
        timeZone={timeZone}
        people={people.filter(({ status }) => status === emailStatus.sent)}
      />
    </>
  );
}
