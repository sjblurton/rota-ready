import { notifiedBy, type PublishResult, type SendUpdatesResult } from '@rota-ready/shared';
import { StaffLinkEmailResults } from '@/features/rota/components/staff-link-email-results/staff-link-email-results';
import { StaffToNotifyList } from '@/features/rota/components/staff-to-notify-list/staff-to-notify-list';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface NotifyResultListProps {
  rotaRef: RotaRef;
  result: PublishResult | SendUpdatesResult;
}

export function NotifyResultList({ rotaRef, result }: NotifyResultListProps) {
  if (result.notifiedBy === notifiedBy.rota_ready) return <StaffLinkEmailResults emails={result.emails} />;
  return (
    <StaffToNotifyList rotaRef={rotaRef} staffMembers={result.staffMembers} />
  );
}
