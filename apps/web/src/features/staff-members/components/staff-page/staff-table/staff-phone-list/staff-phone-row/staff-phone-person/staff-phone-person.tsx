import type { StaffMember } from '@rota-ready/shared';
import { DialogActions } from '@/components/dialog-actions/dialog-actions';
import { StaffLinkDialog } from '@/features/staff-links/components/staff-link-dialog/staff-link-dialog';
import { staffMemberSection } from '@/features/staff-members/components/staff-page/staff-member-section/staff-member-section';
import { ArchiveStaffMemberDialog } from '@/features/staff-members/components/staff-page/archive-staff-member-dialog/archive-staff-member-dialog';
import { StaffPersonLine } from './staff-person-line/staff-person-line';

interface StaffPhonePersonProps {
  venueId: string;
  staffMember: StaffMember;
  onArchived: () => void;
}

const sections = Object.values(staffMemberSection);

export function StaffPhonePerson({ venueId, staffMember, onArchived }: StaffPhonePersonProps) {
  return (
    <>
      <div className="flex flex-col divide-y border-b">
        {sections.map((section) => (
          <StaffPersonLine key={section} venueId={venueId} staffMember={staffMember} section={section} />
        ))}
      </div>
      <DialogActions
        openers={
          <>
            <ArchiveStaffMemberDialog venueId={venueId} staffMember={staffMember} onArchived={onArchived} />
            <StaffLinkDialog venueId={venueId} staffMember={staffMember} />
          </>
        }
      />
    </>
  );
}
