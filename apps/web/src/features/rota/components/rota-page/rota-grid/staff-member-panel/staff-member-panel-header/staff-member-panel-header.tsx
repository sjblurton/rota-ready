import type { StaffMember } from '@rota-ready/shared';
import { PanelHeader } from '@/features/rota/components/rota-page/rota-grid/panel-header/panel-header';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { PanelSummary } from './panel-summary/panel-summary';

interface StaffMemberPanelHeaderProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
}

export function StaffMemberPanelHeader({ rotaRef, staffMember }: StaffMemberPanelHeaderProps) {
  return (
    <PanelHeader title={staffMember.name}>
      <PanelSummary rotaRef={rotaRef} staffMember={staffMember} />
    </PanelHeader>
  );
}
