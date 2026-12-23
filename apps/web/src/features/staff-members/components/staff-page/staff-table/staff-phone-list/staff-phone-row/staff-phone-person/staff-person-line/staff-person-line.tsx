import { feature, planIncludes, type StaffMember } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ChevronRightIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { LeaveGuardDialog } from '@/components/leave-guard-dialog/leave-guard-dialog';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';
import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';
import { useStaffMemberHoursText } from '@/features/staff-members/components/staff-page/use-staff-member-hours-text/use-staff-member-hours-text';
import { useStaffMemberRolesText } from '@/features/staff-members/components/staff-page/use-staff-member-roles-text/use-staff-member-roles-text';
import { UnavailableDatesEditor } from '@/features/unavailable-dates/components/unavailable-dates-editor/unavailable-dates-editor';
import { useUnavailableDatesSummaryText } from '@/features/unavailable-dates/hooks/use-unavailable-dates-summary-text/use-unavailable-dates-summary-text';
import { UnavailableEveryWeekEditor } from '@/features/unavailable-every-week/components/unavailable-every-week-editor/unavailable-every-week-editor';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import {
  staffMemberSection,
  type StaffMemberSection,
} from '@/features/staff-members/components/staff-page/staff-member-section/staff-member-section';
import { StaffMemberDetailsForm } from '@/features/staff-members/components/staff-page/staff-member-details-form/staff-member-details-form';
import { StaffMemberHoursForm } from '@/features/staff-members/components/staff-page/staff-member-hours-form/staff-member-hours-form';
import { StaffMemberNoteForm } from '@/features/staff-members/components/staff-page/staff-member-note-form/staff-member-note-form';
import { StaffMemberRolesForm } from '@/features/staff-members/components/staff-page/staff-member-roles-form/staff-member-roles-form';

interface StaffPersonLineProps {
  venueId: string;
  staffMember: StaffMember;
  section: StaffMemberSection;
}

export function StaffPersonLine({ venueId, staffMember, section }: StaffPersonLineProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const [open, setOpen] = useState(false);
  const rolesText = useStaffMemberRolesText(venueId, staffMember);
  const hoursText = useStaffMemberHoursText(staffMember).text;
  const unavailableText = useUnavailableDatesSummaryText(venueId, staffMember).text;
  const canDraftWithAi = planIncludes(venue.plan, feature.draft_rota);
  const done = () => setOpen(false);
  const leaveGuard = useLeaveGuard({ onLeave: done });

  const lines: Record<StaffMemberSection, { heading: string; summary: ReactNode; form: ReactNode }> = {
    [staffMemberSection.details]: {
      heading: t('staff.sections.details'),
      summary:
        staffMember.email && staffMember.phone
          ? t('staff.sections.contactWithPhone', { email: staffMember.email, phone: staffMember.phone })
          : (staffMember.email ?? staffMember.phone),
      form: <StaffMemberDetailsForm venueId={venueId} staffMember={staffMember} layout="dialog" onDone={done} />,
    },
    [staffMemberSection.roles]: {
      heading: t('staff.sections.roles'),
      summary: rolesText,
      form: <StaffMemberRolesForm venueId={venueId} staffMember={staffMember} layout="dialog" onDone={done} />,
    },
    [staffMemberSection.hours]: {
      heading: t('staff.sections.hours'),
      summary: hoursText,
      form: (
        <StaffMemberHoursForm
          venueId={venueId}
          staffMember={staffMember}
          draftsWithAi={canDraftWithAi}
          layout="dialog"
          onDone={done}
        />
      ),
    },
    [staffMemberSection.note]: {
      heading: t('staff.sections.note'),
      summary: staffMember.note ?? t('staff.note.none'),
      form: (
        <StaffMemberNoteForm
          venueId={venueId}
          staffMember={staffMember}
          draftsWithAi={canDraftWithAi}
          layout="dialog"
          onDone={done}
        />
      ),
    },
    [staffMemberSection.unavailable]: {
      heading: t('unavailableDates.heading'),
      summary: unavailableText,
      form: (
        <div className="flex flex-col gap-8">
          <UnavailableDatesEditor venueId={venueId} staffMember={staffMember} />
          <UnavailableEveryWeekEditor venueId={venueId} staffMember={staffMember} />
        </div>
      ),
    },
  };
  const { heading, summary, form } = lines[section];

  return (
    <>
      <FormDialog
        open={open}
        onOpenChange={(isOpen) => (isOpen ? setOpen(true) : leaveGuard.guard.requestLeave())}
        fullScreenUntil="lg"
        trigger={
          <Button
            variant="ghost"
            className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-semibold">{heading}</span>
              <span className="text-sm wrap-anywhere text-muted-foreground">{summary}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
          </Button>
        }
        title={heading}
        description={staffMember.name}
      >
        <LeaveGuardContext value={leaveGuard.guard}>{form}</LeaveGuardContext>
      </FormDialog>
      <LeaveGuardDialog
        open={leaveGuard.isAsking}
        onKeepEditing={leaveGuard.keepEditing}
        onDiscard={leaveGuard.discard}
      />
    </>
  );
}
