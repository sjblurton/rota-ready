import type { Role, StaffMember } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { StaffLinkDialog } from '@/features/staff-links/components/staff-link-dialog/staff-link-dialog';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { ArchiveStaffMemberDialog } from '@/features/staff-members/components/archive-staff-member-dialog/archive-staff-member-dialog';
import {
  StaffMemberHoursSummary,
  useStaffMemberHoursText,
} from '@/features/staff-members/components/staff-member-hours-summary/staff-member-hours-summary';
import {
  StaffMemberRoleBadges,
  useStaffMemberRolesText,
} from '@/features/staff-members/components/staff-member-role-badges/staff-member-role-badges';
import {
  StaffMemberSections,
  staffMemberSection,
  type StaffMemberSection,
} from '@/features/staff-members/components/staff-member-sections/staff-member-sections';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { UnavailableDatesCellButton } from '@/features/unavailable-dates/components/unavailable-dates-summary/unavailable-dates-summary';

const COLUMNS = 5;

interface StaffRowProps {
  venueId: string;
  staffMember: StaffMember;
  focusEdit: boolean;
  onOpen: (section: StaffMemberSection) => void;
}

function StaffRow({ venueId, staffMember, focusEdit, onOpen }: StaffRowProps) {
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
          aria-label={t('staff.edit.detailsLabel', { name: staffMember.name, email: staffMember.email })}
          className="h-auto w-full flex-col items-start gap-0 rounded-none p-2 text-left font-normal"
          onClick={() => onOpen(staffMemberSection.details)}
        >
          <span className="font-medium">{staffMember.name}</span>{' '}
          <span className="text-xs text-muted-foreground">{staffMember.email}</span>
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

export function StaffTable({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const [departmentId, setDepartmentId] = useState('');

  if (staffMembers.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('staff.empty')}</p>;
  }

  const department = departments.find((candidate) => candidate.id === departmentId);
  const shown = department
    ? staffMembers.filter((staffMember) => worksInDepartment(staffMember, department.id, roles))
    : staffMembers;

  return (
    <div className="flex flex-col gap-4">
      {departments.length > 1 && (
        <DepartmentFilter venueId={venueId} departmentId={department?.id ?? ''} onChange={setDepartmentId} />
      )}
      {department && shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('staff.filter.empty', { department: department.name })}</p>
      ) : (
        <StaffMembersTable venueId={venueId} staffMembers={shown} />
      )}
    </div>
  );
}

function worksInDepartment(staffMember: StaffMember, departmentId: string, roles: Role[]): boolean {
  const departmentIdOf = new Map(roles.map((role) => [role.id, role.departmentId]));
  return staffMember.roles.some((role) => departmentIdOf.get(role.id) === departmentId);
}

interface DepartmentFilterProps {
  venueId: string;
  departmentId: string;
  onChange: (departmentId: string) => void;
}

function DepartmentFilter({ venueId, departmentId, onChange }: DepartmentFilterProps) {
  const { t } = useTranslation();
  const id = useId();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));

  return (
    <Field className="sm:w-56">
      <FieldLabel htmlFor={id}>{t('staff.filter.label')}</FieldLabel>
      <NativeSelect id={id} className="w-full" value={departmentId} onChange={(event) => onChange(event.target.value)}>
        <NativeSelectOption value="">{t('staff.filter.all')}</NativeSelectOption>
        {departments.map((department) => (
          <NativeSelectOption key={department.id} value={department.id}>
            {department.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );
}

function StaffMembersTable({ venueId, staffMembers }: { venueId: string; staffMembers: StaffMember[] }) {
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
