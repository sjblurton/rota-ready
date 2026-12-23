import type { StaffMember } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { useStaffMemberHoursText } from '@/features/staff-members/components/staff-page/use-staff-member-hours-text/use-staff-member-hours-text';
import { useStaffMemberRolesText } from '@/features/staff-members/components/staff-page/use-staff-member-roles-text/use-staff-member-roles-text';
import { useUnavailableDatesSummaryText } from '@/features/unavailable-dates/hooks/use-unavailable-dates-summary-text/use-unavailable-dates-summary-text';

interface UseStaffPhoneRowArguments {
  venueId: string;
  staffMember: StaffMember;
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

export function useStaffPhoneRow({ venueId, staffMember, focusList }: UseStaffPhoneRowArguments) {
  const dialog = usePersonDialog(focusList);
  const rolesText = useStaffMemberRolesText(venueId, staffMember);
  const hoursText = useStaffMemberHoursText(staffMember).text;
  const unavailable = useUnavailableDatesSummaryText(venueId, staffMember);
  return { ...dialog, rolesText, hoursText, unavailable };
}
