import type { StaffMember } from '@rota-ready/shared';
import { useStaffMemberHoursText } from '@/features/staff-members/components/staff-page/use-staff-member-hours-text/use-staff-member-hours-text';

export function StaffMemberHoursSummary({ staffMember }: { staffMember: StaffMember }) {
  const { text, isSet } = useStaffMemberHoursText(staffMember);
  return isSet ? <>{text}</> : <span className="text-muted-foreground">{text}</span>;
}
