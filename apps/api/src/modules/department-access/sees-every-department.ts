import { memberRole, type MemberRole } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export type Asked = { role: MemberRole; userId: string };

type CountDepartmentsWithoutAccessArguments = { venueId: string; userId: string };

function countDepartmentsWithoutAccess(db: DbClient, { venueId, userId }: CountDepartmentsWithoutAccessArguments) {
  return db.department.count({ where: { venueId, access: { none: { userId } } } });
}

export async function seesEveryDepartment(db: DbClient, venueId: string, { role, userId }: Asked) {
  return role === memberRole.owner || (await countDepartmentsWithoutAccess(db, { venueId, userId })) === 0;
}
