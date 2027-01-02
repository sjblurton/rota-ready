import type { StaffMember } from '@rota-ready/shared';
import { StaffLinkDialog } from '@/features/staff-links/components/staff-link-dialog/staff-link-dialog';
import { usePanelStaffLink } from './use-panel-staff-link/use-panel-staff-link';

interface PanelStaffLinkProps {
  venueId: string;
  staffMember: StaffMember;
}

export function PanelStaffLink({ venueId, staffMember }: PanelStaffLinkProps) {
  const { isOffered, layout } = usePanelStaffLink(venueId);

  if (!isOffered) {
    return null;
  }

  return (
    <div className={`flex shrink-0 flex-col ${layout}`}>
      <StaffLinkDialog venueId={venueId} staffMember={staffMember} />
    </div>
  );
}
