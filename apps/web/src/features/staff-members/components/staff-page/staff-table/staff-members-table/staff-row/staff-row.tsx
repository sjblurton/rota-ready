import type { StaffMember } from '@rota-ready/shared';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { TableCell, TableRow } from '@/shadcn/components/ui/table';
import { StaffLinkDialog } from '@/features/staff-links/components/staff-link-dialog/staff-link-dialog';
import { UnavailableDatesCellButton } from '@/features/unavailable-dates/components/unavailable-dates-cell-button/unavailable-dates-cell-button';
import { StaffMemberHoursSummary } from '../staff-member-hours-summary/staff-member-hours-summary';
import { StaffMemberRoleBadges } from '../staff-member-role-badges/staff-member-role-badges';
import { staffMemberSection, type StaffMemberSection } from '../staff-member-sections/staff-member-sections';
import { useStaffMemberHoursText } from '../use-staff-member-hours-text';
import { ArchiveStaffMemberDialog } from './archive-staff-member-dialog/archive-staff-member-dialog';
import { useStaffMemberRolesText } from './use-staff-member-roles-text';

interface StaffRowProps {
  venueId: string;
  staffMember: StaffMember;
  focusEdit: boolean;
  onOpen: (section: StaffMemberSection) => void;
}

export function StaffRow({ venueId, staffMember, focusEdit, onOpen }: StaffRowProps) {
  const { t } = useTranslation();
  const editButton = useRef<HTMLButtonElement>(null);
  const rolesText = useStaffMemberRolesText(venueId, staffMember);
  const hoursText = useStaffMemberHoursText(staffMember).text;

  useEffect(() => {
    if (focusEdit) editButton.current?.focus();
  }, [focusEdit]);

  return (
    <TableRow>
      <TableCell className="p-0">
        <Button
          variant="ghost"
          aria-label={
            staffMember.email
              ? t('staff.edit.detailsLabel', { name: staffMember.name, email: staffMember.email })
              : t('staff.edit.detailsLabelNoEmail', { name: staffMember.name })
          }
          className="h-auto w-full flex-col items-start gap-0 rounded-none p-2 text-left font-normal"
          onClick={() => onOpen(staffMemberSection.details)}
        >
          <span className="font-medium">{staffMember.name}</span>{' '}
          {staffMember.email && <span className="text-xs text-muted-foreground">{staffMember.email}</span>}
        </Button>
      </TableCell>
      <TableCell className="p-0">
        <Button
          variant="ghost"
          aria-label={t('staff.edit.rolesLabel', { roles: rolesText, name: staffMember.name })}
          className="h-auto min-h-12 w-full justify-start rounded-none p-2 font-normal"
          onClick={() => onOpen(staffMemberSection.roles)}
        >
          <StaffMemberRoleBadges venueId={venueId} staffMember={staffMember} />
        </Button>
      </TableCell>
      <TableCell className="p-0">
        <Button
          variant="ghost"
          aria-label={t('staff.edit.hoursLabel', { hours: hoursText, name: staffMember.name })}
          className="h-auto min-h-12 w-full justify-start rounded-none p-2 font-normal"
          onClick={() => onOpen(staffMemberSection.hours)}
        >
          <StaffMemberHoursSummary staffMember={staffMember} />
        </Button>
      </TableCell>
      <TableCell className="p-0">
        <UnavailableDatesCellButton
          venueId={venueId}
          staffMember={staffMember}
          onEdit={() => onOpen(staffMemberSection.unavailable)}
        />
      </TableCell>
      <TableCell>
        <div className="flex justify-end gap-2">
          <Button
            ref={editButton}
            variant="outline"
            size="sm"
            aria-label={t('staff.edit.label', { name: staffMember.name })}
            onClick={() => onOpen(staffMemberSection.details)}
          >
            {t('staff.edit.button')}
          </Button>
          <StaffLinkDialog venueId={venueId} staffMember={staffMember} />
          <ArchiveStaffMemberDialog venueId={venueId} staffMember={staffMember} />
        </div>
      </TableCell>
    </TableRow>
  );
}
