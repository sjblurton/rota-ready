import type { StaffMember } from '@rota-ready/shared';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRoleGroups } from '@/features/staff-members/components/staff-page/use-role-groups/use-role-groups';
import { useStaffMemberRolesText } from '@/features/staff-members/components/staff-page/use-staff-member-roles-text/use-staff-member-roles-text';
import { useUnavailableLines } from '@/features/unavailable-dates/hooks/use-unavailable-lines/use-unavailable-lines';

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

function useRowHoursText({ targetHours: target, maximumHours: maximum }: StaffMember) {
  const { t } = useTranslation();

  if (target !== null && maximum !== null) {
    return t('staff.onPhone.hours.targetAndMaximum', { target, maximum });
  }
  if (target !== null) {
    return t('staff.onPhone.hours.targetOnly', { target });
  }
  if (maximum !== null) {
    return t('staff.onPhone.hours.maximumOnly', { maximum });
  }
  return t('staff.onPhone.hours.none');
}

function useRowUnavailableText({ venueId, staffMember }: Pick<RowArguments, 'venueId' | 'staffMember'>) {
  const { t } = useTranslation();
  const lines = useUnavailableLines({ venueId, staffMemberId: staffMember.id });
  const datesFirst = lines.toSorted((a, b) => Number(a.isEveryWeek) - Number(b.isEveryWeek));

  if (datesFirst.length === 0) {
    return null;
  }
  return t('staff.onPhone.unavailable', { dates: datesFirst.map(({ short }) => short).join(', ') });
}

export function useStaffPhoneRow({ focusList, ...row }: UseStaffPhoneRowArguments) {
  const dialog = usePersonDialog(focusList);
  const rolesText = useRowRolesText(row);
  const hoursText = useRowHoursText(row.staffMember);
  const unavailableText = useRowUnavailableText(row);
  return { ...dialog, rolesText, hoursText, unavailableText };
}
