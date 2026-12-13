import { RotaStatus } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

export async function publishDraftRota(db: DbClient, rotaId: string, publishedAt: Date) {
  const { count } = await db.rota.updateMany({
    where: { id: rotaId, status: RotaStatus.draft },
    data: { status: RotaStatus.published, publishedAt },
  });
  return count === 1;
}

export function findActiveStaffMembersOnRota(db: DbClient, rotaId: string) {
  return db.staffMember.findMany({
    where: { archivedAt: null, shifts: { some: { rotaId } } },
  });
}
