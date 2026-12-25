import type { StaffMember } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePhoneHoursText } from './use-phone-hours-text/use-phone-hours-text';
import { usePhoneUnavailableDates } from './use-phone-unavailable-dates/use-phone-unavailable-dates';

interface RowArguments {
  venueId: string;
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

function useRowUnavailableText({ venueId, staffMember }: RowArguments) {
  const { t } = useTranslation();
  const dates = usePhoneUnavailableDates({ venueId, staffMemberId: staffMember.id });

  if (dates === null) {
    return null;
  }
  return t('staff.onPhone.unavailable', { dates });
}

export function useStaffPhoneRow({ focusList, ...row }: UseStaffPhoneRowArguments) {
  const dialog = usePersonDialog(focusList);
  const hoursText = usePhoneHoursText(row.staffMember);
  const unavailableText = useRowUnavailableText(row);
  return { ...dialog, hoursText, unavailableText };
}
