import { feature, planIncludes, type StaffMember } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { StaffMemberDetailsForm } from '@/features/staff-members/components/staff-page/staff-member-details-form/staff-member-details-form';
import { StaffMemberHoursForm } from '@/features/staff-members/components/staff-page/staff-member-hours-form/staff-member-hours-form';
import { StaffMemberNoteForm } from '@/features/staff-members/components/staff-page/staff-member-note-form/staff-member-note-form';
import { StaffMemberRolesForm } from '@/features/staff-members/components/staff-page/staff-member-roles-form/staff-member-roles-form';
import {
  staffMemberSection,
  type StaffMemberSection,
} from '@/features/staff-members/components/staff-page/staff-member-section/staff-member-section';
import { UnavailableDatesEditor } from '@/features/unavailable-dates/components/unavailable-dates-editor/unavailable-dates-editor';
import { UnavailableEveryWeekEditor } from '@/features/unavailable-every-week/components/unavailable-every-week-editor/unavailable-every-week-editor';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

interface StaffPersonFormProps {
  venueId: string;
  staffMember: StaffMember;
  section: StaffMemberSection;
  onDone: () => void;
}

export function StaffPersonForm({ venueId, staffMember, section, onDone }: StaffPersonFormProps) {
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));

  if (section === staffMemberSection.details) {
    return <StaffMemberDetailsForm venueId={venueId} staffMember={staffMember} layout="dialog" onDone={onDone} />;
  }
  if (section === staffMemberSection.roles) {
    return <StaffMemberRolesForm venueId={venueId} staffMember={staffMember} layout="dialog" onDone={onDone} />;
  }
  if (section === staffMemberSection.hours) {
    return (
      <StaffMemberHoursForm
        venueId={venueId}
        staffMember={staffMember}
        draftsWithAi={planIncludes(venue.plan, feature.draft_rota)}
        layout="dialog"
        onDone={onDone}
      />
    );
  }
  if (section === staffMemberSection.note) {
    return (
      <StaffMemberNoteForm
        venueId={venueId}
        staffMember={staffMember}
        draftsWithAi={planIncludes(venue.plan, feature.draft_rota)}
        layout="dialog"
        onDone={onDone}
      />
    );
  }
  return (
    <DialogBody className="gap-8">
      <UnavailableDatesEditor venueId={venueId} staffMember={staffMember} />
      <UnavailableEveryWeekEditor venueId={venueId} staffMember={staffMember} />
    </DialogBody>
  );
}
