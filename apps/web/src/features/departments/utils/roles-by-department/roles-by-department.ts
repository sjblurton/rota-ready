import type { Department, Role } from '@rota-ready/shared';

export function rolesByDepartment(departments: Department[], roles: Role[]) {
  return departments.map((department) => ({
    department,
    roles: roles.filter((role) => role.departmentId === department.id),
  }));
}
