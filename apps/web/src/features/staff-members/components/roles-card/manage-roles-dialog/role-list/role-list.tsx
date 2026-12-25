import type { Role } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesByDepartment } from '@/features/departments/utils/roles-by-department/roles-by-department';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import type { RoleEdit } from './role-edit';
import { RoleRow } from './role-row/role-row';

export function RoleList({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [editing, setEditing] = useState<RoleEdit | null>(null);
  const stopEditing = (roleId: string) => setEditing((current) => (current?.roleId === roleId ? null : current));

  if (roles.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('roles.card.empty')}</p>;
  }

  function roleRows(label: string, shown: Role[]) {
    return (
      <ul aria-label={label} className="divide-y rounded-md border">
        {shown.map((role) => (
          <li key={role.id} className="px-3 py-2">
            <RoleRow
              venueId={venueId}
              role={role}
              roles={roles}
              departments={departments}
              action={editing?.roleId === role.id ? editing.action : null}
              onEdit={(action) => setEditing({ roleId: role.id, action })}
              onDone={() => stopEditing(role.id)}
            />
          </li>
        ))}
      </ul>
    );
  }

  if (departments.length < 2) {
    return roleRows(t('roles.card.title'), roles);
  }

  return (
    <div className="flex flex-col gap-4">
      {rolesByDepartment(departments, roles)
        .filter((group) => group.roles.length > 0)
        .map(({ department, roles: departmentRoles }) => (
          <section key={department.id} className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">{department.name}</h3>
            {roleRows(t('roles.card.inDepartment', { department: department.name }), departmentRoles)}
          </section>
        ))}
    </div>
  );
}
