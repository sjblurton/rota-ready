import { notifiedBy, type PublishResult, type SendUpdatesResult } from '@rota-ready/shared';

export function notifiedOf(result: PublishResult | SendUpdatesResult) {
  return result.notifiedBy === notifiedBy.rota_ready ? result.emails : result.staffMembers;
}
