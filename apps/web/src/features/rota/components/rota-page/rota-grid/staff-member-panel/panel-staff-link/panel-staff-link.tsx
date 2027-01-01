import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import type { StaffMember } from '@rota-ready/shared';
import { StaffLinkDialog } from '@/features/staff-links/components/staff-link-dialog/staff-link-dialog';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

interface PanelStaffLinkProps {
  venueId: string;
  staffMember: StaffMember;
}

export function PanelStaffLink({ venueId, staffMember }: PanelStaffLinkProps) {
  const isPhone = usePhoneLayout();
  const isManager = useIsManagerOf(venueId);

  if (isManager) {
    return null;
  }

  const layout = isPhone ? '[&>button]:min-h-12.5 [&>button]:text-base [&>button]:font-semibold' : 'items-start';

  return (
    <div className={`flex shrink-0 flex-col ${layout}`}>
      <StaffLinkDialog venueId={venueId} staffMember={staffMember} />
    </div>
  );
}
