import { RotaStatus } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

export function findAPublishedRota(db: DbClient, venueId: string) {
  return db.rota.findFirst({ where: { venueId, status: RotaStatus.published }, select: { id: true } });
}
