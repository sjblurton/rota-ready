import { notifiedBy, type PublishResult, type SendUpdatesResult } from '@rota-ready/shared';
import { StaffLinkEmailResults } from './staff-link-email-results/staff-link-email-results';
import { StaffToNotifyList } from './staff-to-notify-list/staff-to-notify-list';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface NotifyResultListProps {
  rotaRef: RotaRef;
  result: PublishResult | SendUpdatesResult;
}

export function NotifyResultList({ rotaRef, result }: NotifyResultListProps) {
  const { timeZone } = useRotaWeek(rotaRef);
  if (result.notifiedBy === notifiedBy.rota_ready) {
    return <StaffLinkEmailResults timeZone={timeZone} emails={result.emails} />;
  }
  return <StaffToNotifyList timeZone={timeZone} staffMembers={result.staffMembers} />;
}
