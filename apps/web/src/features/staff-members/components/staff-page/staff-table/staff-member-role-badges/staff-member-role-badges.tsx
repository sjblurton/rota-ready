import type { Department, Role, StaffMember, StaffMemberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

interface StaffMemberRoleBadgesProps {
  venueId: string;
  staffMember: StaffMember;
}

interface RoleGroup {
  department: Department | null;
  roles: StaffMemberRole[];
}

function useRoleGroups(venueId: string, staffMember: StaffMember): RoleGroup[] {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));

  if (departments.length < 2) return [{ department: null, roles: usualRoleFirst(staffMember) }];
  return departmentsWorkedBy(staffMember, departments, roles);
}

export function useStaffMemberRolesText(venueId: string, staffMember: StaffMember): string {
  const { t } = useTranslation();
  return useRoleGroups(venueId, staffMember)
    .map(({ department, roles }) => {
      const names = roles.map((role) => role.name).join(', ');
      return department ? `${t('staff.roles.department', { department: department.name })} ${names}` : names;
    })
    .join(', ');
}

export function StaffMemberRoleBadges({ venueId, staffMember }: StaffMemberRoleBadgesProps) {
  const { t } = useTranslation();
  const groups = useRoleGroups(venueId, staffMember);

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {groups.map(({ department, roles }, index) => (
        <Fragment key={department?.id ?? 'all'}>
          {index > 0 && ' '}
          <span className="flex flex-wrap items-center gap-1">
            {index > 0 && (
              <span aria-hidden="true" className="pr-1 text-muted-foreground">
                ·
              </span>
            )}
            {department && (
              <span className="text-xs text-muted-foreground">
                {t('staff.roles.department', { department: department.name })}
              </span>
            )}
            <RoleBadges staffMember={staffMember} roles={roles} />
          </span>
        </Fragment>
      ))}
    </span>
  );
}

function usualRoleFirst(staffMember: StaffMember): StaffMemberRole[] {
  return [staffMember.usualRole, ...staffMember.roles.filter((role) => role.id !== staffMember.usualRole.id)];
}

function departmentsWorkedBy(staffMember: StaffMember, departments: Department[], roles: Role[]): RoleGroup[] {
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

  return roles.map((role, index) => (
    <Fragment key={role.id}>
      {index > 0 && ' '}
      {role.id === staffMember.usualRole.id ? (
        <Badge>
          {role.name}
          <span className="sr-only"> {t('staff.roles.usualSuffix')}</span>
        </Badge>
      ) : (
        <Badge variant="secondary">{role.name}</Badge>
      )}
    </Fragment>
  ));
}
