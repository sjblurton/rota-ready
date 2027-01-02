import { emailStatus, notifiedBy, type PublishResult, type SendUpdatesResult } from '@rota-ready/shared';
import type { PersonToNotify } from '../person-to-notify';

export function useNotifyResultList(result: PublishResult | SendUpdatesResult) {
  const people: PersonToNotify[] = result.notifiedBy === notifiedBy.rota_ready ? result.emails : result.staffMembers;
  const unsent = people.filter(({ status }) => status !== emailStatus.sent);
  const isForOwnerToSend = unsent.every(({ staffLinkToken }) => staffLinkToken === null);

  return { people, unsent, isForOwnerToSend };
}
