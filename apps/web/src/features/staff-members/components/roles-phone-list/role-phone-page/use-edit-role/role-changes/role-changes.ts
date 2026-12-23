import type { Role } from '@rota-ready/shared';

export type RoleDetails = { name: string; departmentId: string };

export function roleChanges(role: Role, { name, departmentId }: RoleDetails) {
  return {
    name: name.trim() === role.name ? undefined : name.trim(),
    departmentId: departmentId === role.departmentId ? undefined : departmentId,
  };
}
