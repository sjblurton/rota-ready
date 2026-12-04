import type { Department, Role, StaffMember, StaffMemberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { departmentsQuery } from '@/features/departments/department-queries';
import { rolesQuery } from '@/features/staff-members/role-queries';

interface StaffMemberRoleBadgesProps {
  venueId: string;
  staffMember: StaffMember;
}

export function StaffMemberRoleBadges({ venueId, staffMember }: StaffMemberRoleBadgesProps) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));

  if (departments.length < 2) {
    return (
      <span className="flex flex-wrap gap-1">
        <RoleBadges staffMember={staffMember} roles={usualRoleFirst(staffMember)} />
      </span>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {departmentsWorkedBy(staffMember, departments, roles).map(({ department, roles: worked }, index) => (
        <span key={department.id} className="flex flex-wrap items-center gap-1">
          {index > 0 && (
            <span aria-hidden="true" className="pr-1 text-muted-foreground">
              ·
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            {t('staff.roles.department', { department: department.name })}
          </span>
          <RoleBadges staffMember={staffMember} roles={worked} />
        </span>
      ))}
    </span>
  );
}

function usualRoleFirst(staffMember: StaffMember): StaffMemberRole[] {
  return [staffMember.usualRole, ...staffMember.roles.filter((role) => role.id !== staffMember.usualRole.id)];
}

function departmentsWorkedBy(staffMember: StaffMember, departments: Department[], roles: Role[]) {
  const departmentIdOf = new Map(roles.map((role) => [role.id, role.departmentId]));
  return departments
    .map((department) => ({
      department,
      roles: usualRoleFirst(staffMember).filter((role) => departmentIdOf.get(role.id) === department.id),
    }))
    .filter(({ roles: worked }) => worked.length > 0);
}

function RoleBadges({ staffMember, roles }: { staffMember: StaffMember; roles: StaffMemberRole[] }) {
  const { t } = useTranslation();

  return roles.map((role) =>
    role.id === staffMember.usualRole.id ? (
      <Badge key={role.id}>
        {role.name}
        <span className="sr-only"> {t('staff.roles.usualSuffix')}</span>
      </Badge>
    ) : (
      <Badge key={role.id} variant="secondary">
        {role.name}
      </Badge>
    ),
  );
}
