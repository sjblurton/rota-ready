import { departmentAccessLevel } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';

export const editableDepartmentOf = (userId: string) =>
  ({
    archivedAt: null,
    access: { some: { userId, level: departmentAccessLevel.edit } },
  }) satisfies Prisma.DepartmentWhereInput;
