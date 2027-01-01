import { rotaStatus } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export function findAPublishedRota(db: DbClient, venueId: string) {
  return db.rota.findFirst({ where: { venueId, status: rotaStatus.published }, select: { id: true } });
}
