import type { StaffMember } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  staffMemberSection,
  type StaffMemberSection,
} from '@/features/staff-members/components/staff-page/staff-member-section/staff-member-section';
import { useStaffMemberHoursText } from '@/features/staff-members/components/staff-page/use-staff-member-hours-text/use-staff-member-hours-text';
import { useStaffMemberRolesText } from '@/features/staff-members/components/staff-page/use-staff-member-roles-text/use-staff-member-roles-text';
import { useUnavailableDatesSummaryText } from '@/features/unavailable-dates/hooks/use-unavailable-dates-summary-text/use-unavailable-dates-summary-text';
import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';

interface UseStaffPersonLineArguments {
  venueId: string;
  staffMember: StaffMember;
  section: StaffMemberSection;
}

function useLineDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const leaveGuard = useLeaveGuard({ onLeave: close });

  function close() {
    setIsOpen(false);
  }

  function changeOpen(isNextOpen: boolean) {
    if (isNextOpen) {
      setIsOpen(true);
      return;
    }
    leaveGuard.requestLeave();
  }

  return { isOpen, changeOpen, close, leaveGuard };
}

function useSectionLine({ venueId, staffMember, section }: UseStaffPersonLineArguments) {
  const { t } = useTranslation();
  const rolesText = useStaffMemberRolesText(venueId, staffMember);
  const hoursText = useStaffMemberHoursText(staffMember).text;
  const unavailableText = useUnavailableDatesSummaryText(venueId, staffMember).text;

  const lines: Record<StaffMemberSection, { heading: string; summary: string | null }> = {
    [staffMemberSection.details]: {
      heading: t('staff.sections.details'),
      summary:
        staffMember.email && staffMember.phone
          ? t('staff.sections.contactWithPhone', { email: staffMember.email, phone: staffMember.phone })
          : (staffMember.email ?? staffMember.phone),
    },
    [staffMemberSection.roles]: { heading: t('staff.sections.roles'), summary: rolesText },
    [staffMemberSection.hours]: { heading: t('staff.sections.hours'), summary: hoursText },
    [staffMemberSection.note]: {
      heading: t('staff.sections.note'),
      summary: staffMember.note ?? t('staff.note.none'),
    },
    [staffMemberSection.unavailable]: { heading: t('unavailableDates.heading'), summary: unavailableText },
  };
  return lines[section];
}

export function useStaffPersonLine(line: UseStaffPersonLineArguments) {
  const dialog = useLineDialog();
  const { heading, summary } = useSectionLine(line);
  return { ...dialog, heading, summary };
}
