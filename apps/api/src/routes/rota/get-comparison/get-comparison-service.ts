import { apiErrorCode, memberRole, type Comparison, type MemberRole } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { compareDepartment } from '#src/modules/comparisons/compare-department.js';
import { canEditDepartment } from '#src/modules/department-access/can-edit-department.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';

interface GetComparisonServiceDependencies {
  db: Db;
  clock: Clock;
}

type GetComparisonArguments = {
  department: RotaDepartment;
  weekStart: string;
  asked: { role: MemberRole; userId: string };
};

export function createGetComparisonService({ db, clock }: GetComparisonServiceDependencies) {
  return async function getComparison(
    venue: Venue,
    { department, weekStart, asked }: GetComparisonArguments,
  ): Promise<Refused<'not_found'> | { ok: true; comparison: Comparison }> {
    const mayCompare =
      asked.role === memberRole.owner ||
      (await canEditDepartment(db, { userId: asked.userId, departmentId: department.id }));
    if (!mayCompare) {
      return refuse(apiErrorCode.not_found);
    }
    return { ok: true, comparison: await compareDepartment({ db, clock }, { venue, department, weekStart }) };
  };
}

export type GetComparisonService = ReturnType<typeof createGetComparisonService>;
