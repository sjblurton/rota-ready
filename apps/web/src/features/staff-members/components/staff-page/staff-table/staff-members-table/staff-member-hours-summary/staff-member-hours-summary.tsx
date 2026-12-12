import type { StaffMember } from '@rota-ready/shared';
import { useStaffMemberHoursText } from '../use-staff-member-hours-text';

export function StaffMemberHoursSummary({ staffMember }: { staffMember: StaffMember }) {
  const { text, isSet } = useStaffMemberHoursText(staffMember);
  return isSet ? <>{text}</> : <span className="text-muted-foreground">{text}</span>;
}
