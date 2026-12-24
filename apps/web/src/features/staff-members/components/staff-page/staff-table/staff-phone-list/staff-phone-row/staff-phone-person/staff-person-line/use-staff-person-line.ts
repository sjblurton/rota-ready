import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import {
  staffMemberSection,
  type StaffMemberSection,
} from '@/features/staff-members/components/staff-page/staff-member-section/staff-member-section';
import { roleLabel } from '@/features/staff-members/utils/role-label/role-label';
import { usePhoneHoursText } from '@/features/staff-members/components/staff-page/staff-table/staff-phone-list/staff-phone-row/use-phone-hours-text/use-phone-hours-text';
import { usePhoneUnavailableDates } from '@/features/staff-members/components/staff-page/staff-table/staff-phone-list/staff-phone-row/use-phone-unavailable-dates/use-phone-unavailable-dates';
import { usualRoleFirst } from '@/features/staff-members/components/staff-page/use-role-groups/use-role-groups';
import { useGuardedDialog } from '@/lib/use-guarded-dialog/use-guarded-dialog';

interface UseStaffPersonLineArguments {
  venueId: string;
  staffMember: StaffMember;
  section: StaffMemberSection;
}

function useSectionLine({ venueId, staffMember, section }: UseStaffPersonLineArguments) {
  const { t } = useTranslation();
  const markedRole = staffMember.roles.length > 1 ? staffMember.usualRole : undefined;
  const roleNames = usualRoleFirst(staffMember).map((role) => roleLabel(t, role, markedRole));
  const hoursText = usePhoneHoursText(staffMember);
  const unavailableDates = usePhoneUnavailableDates({ venueId, staffMemberId: staffMember.id });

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
    [staffMemberSection.unavailable]: {
      heading: t('unavailableDates.heading'),
      summary: unavailableDates ?? t('unavailableDates.none'),
    },
  };
  return lines[section];
}

export function useStaffPersonLine(line: UseStaffPersonLineArguments) {
  const dialog = useGuardedDialog();
  const { heading, summary } = useSectionLine(line);
  return { ...dialog, heading, summary };
}
