import { rotaStatus } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export async function markRotaPublished(db: DbClient, rotaId: string, publishedAt: Date) {
  await db.rota.update({
    where: { id: rotaId },
    data: { status: rotaStatus.published, publishedAt },
  });
}

export function findActiveStaffMembersOnRota(db: DbClient, rotaId: string) {
  return db.staffMember.findMany({
    where: { archivedAt: null, shifts: { some: { rotaId } } },
  });
}
