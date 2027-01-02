import type { Department } from '@rota-ready/shared';

export function canEditDepartment(departments: Pick<Department, 'id' | 'canEdit'>[], departmentId: string) {
  return !!departments.find(({ id }) => id === departmentId)?.canEdit;
}
