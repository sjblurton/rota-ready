import type { StaffMember } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { StaffLinkDialog } from '@/features/staff-links/staff-link-dialog';
import { ArchiveStaffMemberDialog } from '@/features/staff-members/archive-staff-member-dialog';
import { StaffMemberRoleBadges } from '@/features/staff-members/staff-member-role-badges';
import {
  StaffMemberSections,
  staffMemberSection,
  type StaffMemberSection,
} from '@/features/staff-members/staff-member-sections';
import { staffMembersQuery } from '@/features/staff-members/staff-member-queries';

const COLUMNS = 3;

interface StaffRowProps {
  venueId: string;
  staffMember: StaffMember;
  focusEdit: boolean;
  onOpen: (section: StaffMemberSection) => void;
}

function StaffRow({ venueId, staffMember, focusEdit, onOpen }: StaffRowProps) {
  const { t } = useTranslation();
  const editButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focusEdit) editButton.current?.focus();
  }, [focusEdit]);

  return (
    <TableRow>
      <TableCell className="p-0">
        <Button
          variant="ghost"
          aria-label={t('staff.edit.detailsLabel', { name: staffMember.name })}
          className="h-auto w-full flex-col items-start gap-0 rounded-none p-2 text-left font-normal"
          onClick={() => onOpen(staffMemberSection.details)}
        >
          <span className="font-medium">{staffMember.name}</span>
          <span className="text-xs text-muted-foreground">{staffMember.email}</span>
        </Button>
      </TableCell>
      <TableCell className="p-0">
        <Button
          variant="ghost"
          aria-label={t('staff.edit.rolesLabel', { name: staffMember.name })}
          className="h-auto min-h-12 w-full justify-start rounded-none p-2 font-normal"
          onClick={() => onOpen(staffMemberSection.roles)}
        >
          <StaffMemberRoleBadges staffMember={staffMember} />
        </Button>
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

export function StaffTable({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(venueId));
  const [opened, setOpened] = useState<{ id: string; section: StaffMemberSection } | null>(null);
  const [closedId, setClosedId] = useState<string | null>(null);

  if (staffMembers.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('staff.empty')}</p>;
  }

  return (
    <Table aria-label={t('staff.title')}>
      <TableHeader>
        <TableRow>
          <TableHead>{t('staff.name')}</TableHead>
          <TableHead>{t('staff.roles.heading')}</TableHead>
          <TableHead>
            <span className="sr-only">{t('staff.actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {staffMembers.map((staffMember) =>
          opened?.id === staffMember.id ? (
            <TableRow key={staffMember.id} className="hover:bg-transparent">
              <TableCell colSpan={COLUMNS} className="whitespace-normal">
                <StaffMemberSections
                  venueId={venueId}
                  staffMember={staffMember}
                  openFirst={opened.section}
                  onClose={() => {
                    setOpened(null);
                    setClosedId(staffMember.id);
                  }}
                />
              </TableCell>
            </TableRow>
          ) : (
            <StaffRow
              key={staffMember.id}
              venueId={venueId}
              staffMember={staffMember}
              focusEdit={closedId === staffMember.id}
              onOpen={(section) => {
                setOpened({ id: staffMember.id, section });
                setClosedId(null);
              }}
            />
          ),
        )}
      </TableBody>
    </Table>
  );
}
