import type { StaffMember } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shadcn/components/ui/table';
import { StaffMemberSections } from './staff-member-sections/staff-member-sections';
import type { StaffMemberSection } from '@/features/staff-members/components/staff-page/staff-member-section/staff-member-section';
import { StaffRow } from './staff-row/staff-row';

const COLUMNS = 5;

type StaffMembersTableProps = { venueId: string; staffMembers: StaffMember[] };

export function StaffMembersTable({ venueId, staffMembers }: StaffMembersTableProps) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState<{ id: string; section: StaffMemberSection } | null>(null);
  const [closedId, setClosedId] = useState<string | null>(null);

  return (
    <Table aria-label={t('staff.title')}>
      <TableHeader>
        <TableRow>
          <TableHead>{t('staff.name')}</TableHead>
          <TableHead>{t('staff.roles.heading')}</TableHead>
          <TableHead>{t('staff.hours.heading')}</TableHead>
          <TableHead>{t('unavailableDates.heading')}</TableHead>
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
