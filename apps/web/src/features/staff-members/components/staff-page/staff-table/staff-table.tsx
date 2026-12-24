import type { Role, StaffMember } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { DepartmentFilter } from './department-filter/department-filter';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { StaffPhoneList } from './staff-phone-list/staff-phone-list';
import { StaffMembersTable } from './staff-members-table/staff-members-table';

interface StaffTableProps {
  venueId: string;
  departmentId: string;
  onDepartmentChange: (departmentId: string) => void;
  phoneListRef: RefObject<HTMLDivElement | null>;
}

export function StaffTable({ venueId, departmentId, onDepartmentChange, phoneListRef }: StaffTableProps) {
  const { t } = useTranslation();
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const isPhone = usePhoneLayout();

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
        <DepartmentFilter venueId={venueId} departmentId={department?.id ?? ''} onChange={onDepartmentChange} />
      )}
      {department && shown.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('staff.filter.empty', { department: department.name })}</p>
      )}
      {shown.length > 0 && isPhone && (
        <StaffPhoneList
          venueId={venueId}
          departmentId={department?.id ?? ''}
          staffMembers={shown}
          listRef={phoneListRef}
        />
      )}
      {shown.length > 0 && !isPhone && <StaffMembersTable venueId={venueId} staffMembers={shown} />}
    </div>
  );
}

function worksInDepartment(staffMember: StaffMember, departmentId: string, roles: Role[]): boolean {
  const departmentIdOf = new Map(roles.map((role) => [role.id, role.departmentId]));
  return staffMember.roles.some((role) => departmentIdOf.get(role.id) === departmentId);
}
