import type { Role } from '@rota-ready/shared';

export function mergeTargets(roles: Role[], role: Role) {
  return roles.filter((other) => other.id !== role.id && other.departmentId === role.departmentId);
}
