import type { StaffMember } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRoleGroups } from '@/features/staff-members/components/staff-page/use-role-groups/use-role-groups';
import { useStaffMemberRolesText } from '@/features/staff-members/components/staff-page/use-staff-member-roles-text/use-staff-member-roles-text';
import { usePhoneHoursText } from './use-phone-hours-text/use-phone-hours-text';
import { usePhoneUnavailableDates } from './use-phone-unavailable-dates/use-phone-unavailable-dates';

interface RowArguments {
  venueId: string;
  departmentId: string;
  staffMember: StaffMember;
}

interface UseStaffPhoneRowArguments extends RowArguments {
  focusList: () => void;
}

function usePersonDialog(focusList: () => void) {
  const [isOpen, setIsOpen] = useState(false);
  const archivedRef = useRef(false);

  function closeAfterArchiving() {
    archivedRef.current = true;
    setIsOpen(false);
  }

  function focusListAfterArchiving(event: Event) {
    if (!archivedRef.current) {
      return;
    }
    event.preventDefault();
    focusList();
  }

  return { isOpen, setIsOpen, closeAfterArchiving, focusListAfterArchiving };
}

function useRowRolesText({ venueId, departmentId, staffMember }: RowArguments) {
  const everyRole = useStaffMemberRolesText(venueId, staffMember);
  const picked = useRoleGroups(venueId, staffMember).find(({ department }) => department?.id === departmentId);

  if (!picked) {
    return everyRole;
  }
  return picked.roles.map((role) => role.name).join(', ');
}

function useRowUnavailableText({ venueId, staffMember }: Pick<RowArguments, 'venueId' | 'staffMember'>) {
  const { t } = useTranslation();
  const dates = usePhoneUnavailableDates({ venueId, staffMemberId: staffMember.id });

  if (dates === null) {
    return null;
  }
  return t('staff.onPhone.unavailable', { dates });
}

export function useStaffPhoneRow({ focusList, ...row }: UseStaffPhoneRowArguments) {
  const dialog = usePersonDialog(focusList);
  const rolesText = useRowRolesText(row);
  const hoursText = usePhoneHoursText(row.staffMember);
  const unavailableText = useRowUnavailableText(row);
  return { ...dialog, rolesText, hoursText, unavailableText };
}
