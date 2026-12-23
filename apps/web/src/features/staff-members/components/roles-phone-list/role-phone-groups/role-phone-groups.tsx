import type { Department, Role } from '@rota-ready/shared';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { rolesByDepartment } from '@/features/departments/utils/roles-by-department/roles-by-department';
import { RoleRows } from './role-rows/role-rows';

type RolePhoneGroupsProps = {
  departments: Department[];
  roles: Role[];
  registerRow: (roleId: string) => Ref<HTMLButtonElement>;
  onOpen: (role: Role) => void;
};

export function RolePhoneGroups({ departments, roles, registerRow, onOpen }: RolePhoneGroupsProps) {
  const { t } = useTranslation();

  if (departments.length < 2) {
    return <RoleRows label={t('roles.card.title')} roles={roles} registerRow={registerRow} onOpen={onOpen} />;
  }

  return rolesByDepartment(departments, roles)
    .filter((group) => group.roles.length > 0)
    .map(({ department, roles: departmentRoles }) => (
      <section key={department.id} className="flex flex-col gap-1">
        <h3 className="text-sm font-medium">{department.name}</h3>
        <RoleRows
          label={t('roles.card.inDepartment', { department: department.name })}
          roles={departmentRoles}
          registerRow={registerRow}
          onOpen={onOpen}
        />
      </section>
    ));
}
