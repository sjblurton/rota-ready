import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import {
  staffMemberSection,
  type StaffMemberSection,
} from '@/features/staff-members/components/staff-page/staff-member-section/staff-member-section';
import { useStaffMemberHoursText } from '@/features/staff-members/components/staff-page/use-staff-member-hours-text/use-staff-member-hours-text';
import { usualRoleFirst } from '@/features/staff-members/components/staff-page/use-role-groups/use-role-groups';
import { useUnavailableDatesSummaryText } from '@/features/unavailable-dates/hooks/use-unavailable-dates-summary-text/use-unavailable-dates-summary-text';
import { useGuardedDialog } from '@/lib/use-guarded-dialog/use-guarded-dialog';

interface UseStaffPersonLineArguments {
  venueId: string;
  staffMember: StaffMember;
  section: StaffMemberSection;
}

function useSectionLine({ venueId, staffMember, section }: UseStaffPersonLineArguments) {
  const { t } = useTranslation();
  const roleNames = usualRoleFirst(staffMember).map((role) => role.name);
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
    [staffMemberSection.roles]: { heading: t('staff.sections.roles'), summary: roleNames.join(', ') },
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
  const dialog = useGuardedDialog();
  const { heading, summary } = useSectionLine(line);
  return { ...dialog, heading, summary };
}
