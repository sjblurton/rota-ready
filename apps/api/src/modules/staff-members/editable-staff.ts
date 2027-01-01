import { departmentAccessLevel } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';

export const editableDepartmentOf = (userId: string) =>
  ({
    archivedAt: null,
    access: { some: { userId, level: departmentAccessLevel.edit } },
  }) satisfies Prisma.DepartmentWhereInput;

export function worksInOrIsListedOn(department: Prisma.DepartmentWhereInput): Prisma.StaffMemberWhereInput {
  return {
    OR: [
      { roles: { some: { role: { archivedAt: null, department } } } },
      { rotaRows: { some: { rota: { department } } } },
      { shifts: { some: { rota: { department } } } },
    ],
  };
}
